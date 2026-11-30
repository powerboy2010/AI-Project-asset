import type { Prisma, User } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/config";
import { normalizeUsername } from "@/lib/auth/login";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { deleteUserSessions } from "@/lib/auth/session";
import { th } from "@/messages/th";

/** Who is performing the action. Comes from requireUser() in the server action. */
export type Actor = { id: string; role: "ADMIN" | "USER" };

export class ServiceError extends Error {
  constructor(
    public readonly code: "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "INVALID",
    message: string,
  ) {
    super(message);
  }
}

const t = th.users.errors;

function assertAdmin(actor: Actor) {
  if (actor.role !== "ADMIN") throw new ServiceError("FORBIDDEN", t.forbidden);
}

function assertPassword(password: string) {
  if (password.length < MIN_PASSWORD_LENGTH) throw new ServiceError("INVALID", t.passwordTooShort);
}

/** Fields safe to put in the audit log (never the password hash). */
function snapshot(u: User) {
  return {
    username: u.username,
    fullName: u.fullName,
    email: u.email,
    departmentId: u.departmentId,
    role: u.role,
    status: u.status,
    deletedAt: u.deletedAt?.toISOString() ?? null,
  } satisfies Prisma.InputJsonValue;
}

async function getActiveUser(id: string) {
  const user = await prisma.user.findFirst({ where: { id, deletedAt: null } });
  if (!user) throw new ServiceError("NOT_FOUND", t.notFound);
  return user;
}

/** Refuse a change that would leave no active admin who can log in. */
async function assertNotLastAdmin(user: User) {
  if (user.role !== "ADMIN" || user.status !== "ACTIVE") return;
  const others = await prisma.user.count({
    where: { role: "ADMIN", status: "ACTIVE", deletedAt: null, id: { not: user.id } },
  });
  if (others === 0) throw new ServiceError("CONFLICT", t.lastAdmin);
}

function isUniqueViolation(err: unknown) {
  return typeof err === "object" && err !== null && "code" in err && err.code === "P2002";
}

// ---------- queries ----------

export async function listUsers(actor: Actor, opts: { q?: string } = {}) {
  assertAdmin(actor);
  const q = opts.q?.trim();
  const users = await prisma.user.findMany({
    where: {
      deletedAt: null,
      ...(q
        ? {
            OR: [
              { username: { contains: q, mode: "insensitive" } },
              { fullName: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: { department: true },
    orderBy: [{ role: "asc" }, { username: "asc" }],
  });
  const throttles = await prisma.loginThrottle.findMany({
    where: { username: { in: users.map((u) => u.username) }, lockedUntil: { gt: new Date() } },
  });
  const locked = new Map(throttles.map((r) => [r.username, r.lockedUntil!]));
  return users.map((u) => ({
    id: u.id,
    username: u.username,
    fullName: u.fullName,
    email: u.email,
    department: u.department?.name ?? null,
    role: u.role,
    status: u.status,
    lastLoginAt: u.lastLoginAt,
    loginLockedUntil: locked.get(u.username) ?? null,
  }));
}

export async function getUserDetail(actor: Actor, id: string) {
  assertAdmin(actor);
  const user = await getActiveUser(id);
  const [throttle, recentLogs] = await Promise.all([
    prisma.loginThrottle.findUnique({ where: { username: user.username } }),
    prisma.auditLog.findMany({
      where: {
        OR: [
          { entity: "User", entityId: user.id },
          { entity: "Login", entityId: user.username },
        ],
      },
      orderBy: { at: "desc" },
      take: 20,
      include: { actor: { select: { username: true } } },
    }),
  ]);
  const { passwordHash: _omit, ...safe } = user;
  return {
    user: safe,
    loginLockedUntil:
      throttle?.lockedUntil && throttle.lockedUntil > new Date() ? throttle.lockedUntil : null,
    failedCount: throttle?.failedCount ?? 0,
    recentLogs,
  };
}

export async function listDepartments() {
  return prisma.department.findMany({ orderBy: { name: "asc" } });
}

// ---------- admin mutations ----------

export type UserFields = {
  fullName: string;
  email?: string | null;
  departmentId?: number | null;
  role: "ADMIN" | "USER";
};

export async function createUser(
  actor: Actor,
  input: UserFields & { username: string; password: string },
) {
  assertAdmin(actor);
  assertPassword(input.password);
  const username = normalizeUsername(input.username);
  const passwordHash = await hashPassword(input.password);
  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username,
          fullName: input.fullName.trim(),
          email: input.email?.trim() || null,
          departmentId: input.departmentId ?? null,
          role: input.role,
          authSource: "LOCAL",
          passwordHash,
          mustChangePassword: true,
        },
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: "CREATE",
        entity: "User",
        entityId: user.id,
        after: snapshot(user),
      });
      return user;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ServiceError("CONFLICT", t.usernameTaken);
    throw err;
  }
}

export async function updateUser(actor: Actor, id: string, input: UserFields) {
  assertAdmin(actor);
  const before = await getActiveUser(id);
  if (before.role === "ADMIN" && input.role !== "ADMIN") await assertNotLastAdmin(before);

  return prisma.$transaction(async (tx) => {
    const after = await tx.user.update({
      where: { id },
      data: {
        fullName: input.fullName.trim(),
        email: input.email?.trim() || null,
        departmentId: input.departmentId ?? null,
        role: input.role,
      },
    });
    await writeAudit(tx, {
      actorId: actor.id,
      action: "UPDATE",
      entity: "User",
      entityId: id,
      before: snapshot(before),
      after: snapshot(after),
    });
    return after;
  });
}

export async function resetPassword(actor: Actor, id: string, newPassword: string) {
  assertAdmin(actor);
  assertPassword(newPassword);
  const user = await getActiveUser(id);
  if (user.authSource !== "LOCAL") throw new ServiceError("INVALID", t.notLocal);
  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { passwordHash, mustChangePassword: true } });
    await writeAudit(tx, {
      actorId: actor.id,
      action: "PASSWORD_RESET",
      entity: "User",
      entityId: id,
    });
  });
  await deleteUserSessions(id);
}

export async function setBlocked(actor: Actor, id: string, blocked: boolean) {
  assertAdmin(actor);
  const user = await getActiveUser(id);
  if (blocked && user.id === actor.id) throw new ServiceError("CONFLICT", t.cannotBlockSelf);
  if (blocked) await assertNotLastAdmin(user);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { status: blocked ? "BLOCKED" : "ACTIVE" } });
    await writeAudit(tx, {
      actorId: actor.id,
      action: blocked ? "BLOCK" : "UNBLOCK",
      entity: "User",
      entityId: id,
      before: { status: user.status },
      after: { status: blocked ? "BLOCKED" : "ACTIVE" },
    });
  });
  // Sessions are also refused on the next request by validateSessionToken; this just cleans up.
  if (blocked) await deleteUserSessions(id);
}

export async function unlockLogin(actor: Actor, id: string) {
  assertAdmin(actor);
  const user = await getActiveUser(id);
  await prisma.$transaction(async (tx) => {
    await tx.loginThrottle.deleteMany({ where: { username: user.username } });
    await writeAudit(tx, {
      actorId: actor.id,
      action: "LOGIN_UNLOCK",
      entity: "User",
      entityId: id,
    });
  });
}

export async function deleteUser(actor: Actor, id: string) {
  assertAdmin(actor);
  const user = await getActiveUser(id);
  if (user.id === actor.id) throw new ServiceError("CONFLICT", t.cannotDeleteSelf);
  await assertNotLastAdmin(user);

  await prisma.$transaction(async (tx) => {
    const after = await tx.user.update({ where: { id }, data: { deletedAt: new Date() } });
    await writeAudit(tx, {
      actorId: actor.id,
      action: "DELETE",
      entity: "User",
      entityId: id,
      before: snapshot(user),
      after: snapshot(after),
    });
  });
  await deleteUserSessions(id);
}

// ---------- self-service ----------

export async function changeOwnPassword(
  actor: Actor,
  input: { currentPassword: string; newPassword: string; keepSessionId?: string },
) {
  assertPassword(input.newPassword);
  const user = await getActiveUser(actor.id);
  if (user.authSource !== "LOCAL" || !user.passwordHash)
    throw new ServiceError("INVALID", t.notLocal);
  if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
    throw new ServiceError("INVALID", t.currentPasswordWrong);
  }
  if (input.currentPassword === input.newPassword)
    throw new ServiceError("INVALID", t.passwordSame);

  const passwordHash = await hashPassword(input.newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash, mustChangePassword: false },
    });
    await writeAudit(tx, {
      actorId: user.id,
      action: "PASSWORD_CHANGE",
      entity: "User",
      entityId: user.id,
    });
  });
  // Sign out other devices; keep the one the user is on.
  await deleteUserSessions(user.id, input.keepSessionId);
}
