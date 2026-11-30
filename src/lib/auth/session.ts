import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { SESSION_TOUCH_MS, SESSION_TTL_MS } from "./config";

export type SessionUser = {
  id: string;
  username: string;
  fullName: string;
  role: "ADMIN" | "USER";
  mustChangePassword: boolean;
};

export type ValidSession = { sessionId: string; user: SessionUser };

/** The cookie holds a random token; the DB only stores its SHA-256, so a DB leak can't be replayed. */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  userId: string,
  meta: { ip?: string | null; userAgent?: string | null } = {},
  now: Date = new Date(),
): Promise<{ token: string; expiresAt: Date }> {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await prisma.session.create({
    data: {
      id: hashToken(token),
      userId,
      expiresAt,
      createdAt: now,
      lastSeenAt: now,
      ip: meta.ip ?? null,
      userAgent: meta.userAgent?.slice(0, 300) ?? null,
    },
  });
  return { token, expiresAt };
}

/**
 * Check a session token on every request. Returns null (and removes the session) when it is
 * expired, or when the user has since been blocked or deleted - so blocking takes effect at once.
 */
export async function validateSessionToken(
  token: string | undefined | null,
  now: Date = new Date(),
): Promise<ValidSession | null> {
  if (!token) return null;
  const id = hashToken(token);
  const session = await prisma.session.findUnique({ where: { id }, include: { user: true } });
  if (!session) return null;

  const { user } = session;
  if (session.expiresAt <= now || user.status !== "ACTIVE" || user.deletedAt !== null) {
    await prisma.session.deleteMany({ where: { id } });
    return null;
  }

  if (now.getTime() - session.lastSeenAt.getTime() > SESSION_TOUCH_MS) {
    await prisma.session.updateMany({ where: { id }, data: { lastSeenAt: now } });
  }

  return {
    sessionId: id,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
    },
  };
}

export async function deleteSessionByToken(token: string) {
  await prisma.session.deleteMany({ where: { id: hashToken(token) } });
}

/** Log a user out everywhere, optionally keeping one session (e.g. the one changing the password). */
export async function deleteUserSessions(userId: string, exceptSessionId?: string) {
  await prisma.session.deleteMany({
    where: { userId, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
  });
}

export async function deleteExpiredSessions(now: Date = new Date()) {
  await prisma.session.deleteMany({ where: { expiresAt: { lte: now } } });
}
