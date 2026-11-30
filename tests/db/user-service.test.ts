import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { attemptLogin } from "@/lib/auth/login";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, validateSessionToken } from "@/lib/auth/session";
import { MAX_FAILED_LOGINS } from "@/lib/auth/config";
import {
  changeOwnPassword,
  createUser,
  deleteUser,
  listUsers,
  resetPassword,
  ServiceError,
  setBlocked,
  unlockLogin,
  updateUser,
  type Actor,
} from "@/lib/users/service";
import { errorOf, resetDatabase } from "./helpers";

let admin: Actor;
let normal: Actor;

async function expectServiceError(promise: Promise<unknown>, code: ServiceError["code"]) {
  const err = await errorOf(promise);
  expect(err).toBeInstanceOf(ServiceError);
  expect((err as ServiceError).code).toBe(code);
}

const newUser = {
  username: "Malee",
  fullName: "Malee Suksan",
  email: "malee@example.com",
  role: "USER" as const,
  password: "initial-pass-1",
};

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await resetDatabase();
  const hash = await hashPassword("admin-pass-123");
  admin = await prisma.user.create({
    data: { username: "admin", fullName: "Admin", role: "ADMIN", passwordHash: hash },
  });
  normal = await prisma.user.create({
    data: { username: "user1", fullName: "User One", role: "USER", passwordHash: hash },
  });
});

describe("permissions", () => {
  it("a normal user cannot call any admin action", async () => {
    const id = normal.id;
    await expectServiceError(listUsers(normal), "FORBIDDEN");
    await expectServiceError(createUser(normal, newUser), "FORBIDDEN");
    await expectServiceError(updateUser(normal, id, { fullName: "x", role: "ADMIN" }), "FORBIDDEN");
    await expectServiceError(resetPassword(normal, id, "another-pass"), "FORBIDDEN");
    await expectServiceError(setBlocked(normal, admin.id, true), "FORBIDDEN");
    await expectServiceError(unlockLogin(normal, id), "FORBIDDEN");
    await expectServiceError(deleteUser(normal, admin.id), "FORBIDDEN");
  });
});

describe("createUser", () => {
  it("creates a user with a lower-cased username, hashed password and forced password change", async () => {
    const user = await createUser(admin, newUser);
    expect(user.username).toBe("malee");
    expect(user.mustChangePassword).toBe(true);
    expect(await verifyPassword(user.passwordHash!, newUser.password)).toBe(true);

    const log = await prisma.auditLog.findFirstOrThrow({
      where: { action: "CREATE", entityId: user.id },
    });
    expect(log.actorId).toBe(admin.id);
    expect(JSON.stringify(log.after)).not.toContain(user.passwordHash!);
  });

  it("rejects a username that already exists (any case)", async () => {
    await createUser(admin, newUser);
    await expectServiceError(createUser(admin, { ...newUser, username: "MALEE" }), "CONFLICT");
  });

  it("rejects a short password", async () => {
    await expectServiceError(createUser(admin, { ...newUser, password: "short" }), "INVALID");
  });
});

describe("updateUser", () => {
  it("records before and after values in the audit log", async () => {
    await updateUser(admin, normal.id, { fullName: "User Renamed", role: "USER", email: "u@x.co" });
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: "UPDATE" } });
    expect(log.before).toMatchObject({ fullName: "User One", email: null });
    expect(log.after).toMatchObject({ fullName: "User Renamed", email: "u@x.co" });
  });

  it("refuses to demote the last active admin", async () => {
    await expectServiceError(
      updateUser(admin, admin.id, { fullName: "A", role: "USER" }),
      "CONFLICT",
    );
  });
});

describe("block / unblock", () => {
  it("blocking logs the user out at once and stops new logins", async () => {
    const { token } = await createSession(normal.id);
    await setBlocked(admin, normal.id, true);

    expect(await validateSessionToken(token)).toBeNull();
    expect(await attemptLogin({ username: "user1", password: "admin-pass-123" })).toMatchObject({
      reason: "BLOCKED",
    });

    await setBlocked(admin, normal.id, false);
    expect((await attemptLogin({ username: "user1", password: "admin-pass-123" })).ok).toBe(true);
  });

  it("an admin cannot block themselves", async () => {
    await expectServiceError(setBlocked(admin, admin.id, true), "CONFLICT");
  });
});

describe("unlockLogin", () => {
  it("lets a throttled user try again before the 5 minutes are up", async () => {
    for (let i = 0; i < MAX_FAILED_LOGINS; i++) {
      await attemptLogin({ username: "user1", password: "wrong" });
    }
    expect(await attemptLogin({ username: "user1", password: "admin-pass-123" })).toMatchObject({
      reason: "THROTTLED",
    });

    await unlockLogin(admin, normal.id);

    expect((await attemptLogin({ username: "user1", password: "admin-pass-123" })).ok).toBe(true);
    expect(await prisma.auditLog.count({ where: { action: "LOGIN_UNLOCK" } })).toBe(1);
  });
});

describe("resetPassword", () => {
  it("sets a new password, forces a change and signs the user out everywhere", async () => {
    const { token } = await createSession(normal.id);
    await resetPassword(admin, normal.id, "brand-new-pass");

    const user = await prisma.user.findUniqueOrThrow({ where: { id: normal.id } });
    expect(user.mustChangePassword).toBe(true);
    expect(await verifyPassword(user.passwordHash!, "brand-new-pass")).toBe(true);
    expect(await validateSessionToken(token)).toBeNull();
  });
});

describe("deleteUser", () => {
  it("soft-deletes, keeps the row, frees the username and signs the user out", async () => {
    const { token } = await createSession(normal.id);
    await deleteUser(admin, normal.id);

    const row = await prisma.user.findUniqueOrThrow({ where: { id: normal.id } });
    expect(row.deletedAt).not.toBeNull();
    expect(await validateSessionToken(token)).toBeNull();
    expect((await listUsers(admin)).map((u) => u.username)).not.toContain("user1");
    await createUser(admin, { ...newUser, username: "user1" });
  });

  it("an admin cannot delete themselves", async () => {
    await expectServiceError(deleteUser(admin, admin.id), "CONFLICT");
  });
});

describe("changeOwnPassword", () => {
  it("requires the current password", async () => {
    await expectServiceError(
      changeOwnPassword(normal, { currentPassword: "wrong", newPassword: "next-pass-123" }),
      "INVALID",
    );
  });

  it("changes the password, clears the forced-change flag and keeps only the current session", async () => {
    await prisma.user.update({ where: { id: normal.id }, data: { mustChangePassword: true } });
    const here = await createSession(normal.id);
    const elsewhere = await createSession(normal.id);
    const current = await validateSessionToken(here.token);

    await changeOwnPassword(normal, {
      currentPassword: "admin-pass-123",
      newPassword: "next-pass-123",
      keepSessionId: current!.sessionId,
    });

    const user = await prisma.user.findUniqueOrThrow({ where: { id: normal.id } });
    expect(user.mustChangePassword).toBe(false);
    expect(await verifyPassword(user.passwordHash!, "next-pass-123")).toBe(true);
    expect(await validateSessionToken(here.token)).not.toBeNull();
    expect(await validateSessionToken(elsewhere.token)).toBeNull();
  });
});
