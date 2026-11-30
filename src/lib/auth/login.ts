import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { LOGIN_LOCK_MS, MAX_FAILED_LOGINS } from "./config";
import { dummyPasswordHash, providerFor } from "./provider";
import { verifyPassword } from "./password";
import { createSession, deleteExpiredSessions, type SessionUser } from "./session";

export type LoginInput = {
  username: string;
  password: string;
  ip?: string | null;
  userAgent?: string | null;
};

export type LoginResult =
  | { ok: true; token: string; expiresAt: Date; user: SessionUser }
  /** INVALID: wrong username or password - same answer either way. */
  | { ok: false; reason: "INVALID" }
  /** THROTTLED: too many failures; the password was NOT checked. */
  | { ok: false; reason: "THROTTLED"; retryAfterSeconds: number }
  | { ok: false; reason: "BLOCKED" };

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

/**
 * Log in with the throttle rules from the design:
 * - 5 wrong attempts in a row on a username -> wait 5 minutes (tracked even for unknown usernames)
 * - while waiting, the password is not checked at all, even if it is right
 * - success, or the wait running out, resets the counter
 * Every outcome is written to the audit log.
 */
export async function attemptLogin(
  input: LoginInput,
  now: Date = new Date(),
): Promise<LoginResult> {
  const username = normalizeUsername(input.username);
  const ip = input.ip ?? null;
  const audit = (action: string, actorId: string | null, after?: object) =>
    writeAudit(prisma, {
      action,
      entity: "Login",
      entityId: username,
      actorId,
      ip,
      after: after as never,
    });

  if (!username || !input.password) return { ok: false, reason: "INVALID" };

  const throttle = await prisma.loginThrottle.findUnique({ where: { username } });
  if (throttle?.lockedUntil && throttle.lockedUntil > now) {
    await audit("LOGIN_THROTTLED", null);
    return {
      ok: false,
      reason: "THROTTLED",
      retryAfterSeconds: secondsUntil(throttle.lockedUntil, now),
    };
  }
  if (throttle?.lockedUntil) {
    // The wait is over: start counting again from zero.
    await prisma.loginThrottle.update({
      where: { username },
      data: { failedCount: 0, lockedUntil: null },
    });
  }

  const user = await prisma.user.findFirst({ where: { username, deletedAt: null } });
  const provider = user ? providerFor(user.authSource) : undefined;
  let passwordOk: boolean;
  if (user && provider) {
    passwordOk = await provider.verify(user, input.password);
  } else {
    // Spend the same time as a real check so response time doesn't reveal unknown usernames.
    await verifyPassword(await dummyPasswordHash(), input.password);
    passwordOk = false;
  }

  if (!user || !passwordOk) {
    const row = await prisma.loginThrottle.upsert({
      where: { username },
      create: { username, failedCount: 1 },
      update: { failedCount: { increment: 1 } },
    });
    await audit("LOGIN_FAILED", user?.id ?? null, { failedCount: row.failedCount });

    if (row.failedCount >= MAX_FAILED_LOGINS) {
      const lockedUntil = new Date(now.getTime() + LOGIN_LOCK_MS);
      await prisma.loginThrottle.update({ where: { username }, data: { lockedUntil } });
      await audit("LOGIN_THROTTLED", null, { lockedUntil: lockedUntil.toISOString() });
      return { ok: false, reason: "THROTTLED", retryAfterSeconds: secondsUntil(lockedUntil, now) };
    }
    return { ok: false, reason: "INVALID" };
  }

  if (user.status !== "ACTIVE") {
    await audit("LOGIN_BLOCKED", user.id);
    return { ok: false, reason: "BLOCKED" };
  }

  await prisma.loginThrottle.deleteMany({ where: { username } });
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: now } });
  await deleteExpiredSessions(now);
  const session = await createSession(user.id, { ip, userAgent: input.userAgent }, now);
  await audit("LOGIN_SUCCESS", user.id);

  return {
    ok: true,
    ...session,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
    },
  };
}

function secondsUntil(until: Date, now: Date): number {
  return Math.max(1, Math.ceil((until.getTime() - now.getTime()) / 1000));
}
