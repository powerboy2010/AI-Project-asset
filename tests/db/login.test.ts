import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { attemptLogin } from "@/lib/auth/login";
import { hashPassword } from "@/lib/auth/password";
import { validateSessionToken } from "@/lib/auth/session";
import { LOGIN_LOCK_MS, MAX_FAILED_LOGINS, SESSION_TTL_MS } from "@/lib/auth/config";
import { resetDatabase } from "./helpers";

const PASSWORD = "correct-horse-1";
const t0 = new Date("2026-12-01T09:00:00Z");
const at = (ms: number) => new Date(t0.getTime() + ms);

async function makeUser(
  overrides: Partial<{ username: string; status: "ACTIVE" | "BLOCKED" }> = {},
) {
  return prisma.user.create({
    data: {
      username: overrides.username ?? "somchai",
      fullName: "Somchai Jaidee",
      status: overrides.status ?? "ACTIVE",
      passwordHash: await hashPassword(PASSWORD),
    },
  });
}

async function failTimes(n: number, username = "somchai", now = t0) {
  for (let i = 0; i < n; i++) await attemptLogin({ username, password: "wrong-pass" }, now);
}

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await resetDatabase();
});

describe("attemptLogin", () => {
  it("logs in with the right password, creates a session and audits it", async () => {
    const user = await makeUser();
    const result = await attemptLogin({ username: " SomChai ", password: PASSWORD }, t0);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.user.id).toBe(user.id);
    expect(result.expiresAt.getTime()).toBe(t0.getTime() + SESSION_TTL_MS);
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(1);
    expect(await prisma.auditLog.count({ where: { action: "LOGIN_SUCCESS" } })).toBe(1);
  });

  it("gives the same answer for a wrong password and an unknown username", async () => {
    await makeUser();
    const wrongPassword = await attemptLogin({ username: "somchai", password: "nope" }, t0);
    const unknownUser = await attemptLogin({ username: "nobody", password: "nope" }, t0);
    expect(wrongPassword).toEqual({ ok: false, reason: "INVALID" });
    expect(unknownUser).toEqual({ ok: false, reason: "INVALID" });
  });

  it(`throttles after ${MAX_FAILED_LOGINS} wrong passwords in a row`, async () => {
    await makeUser();
    await failTimes(MAX_FAILED_LOGINS - 1);
    const fifth = await attemptLogin({ username: "somchai", password: "wrong" }, t0);
    expect(fifth).toEqual({
      ok: false,
      reason: "THROTTLED",
      retryAfterSeconds: LOGIN_LOCK_MS / 1000,
    });
  });

  it("rejects the 6th attempt even with the correct password, without checking it", async () => {
    await makeUser();
    await failTimes(MAX_FAILED_LOGINS);

    const sixth = await attemptLogin({ username: "somchai", password: PASSWORD }, at(60_000));

    expect(sixth).toEqual({ ok: false, reason: "THROTTLED", retryAfterSeconds: 240 });
    expect(await prisma.session.count()).toBe(0);
    // No new LOGIN_FAILED row: the password was not evaluated while throttled.
    expect(await prisma.auditLog.count({ where: { action: "LOGIN_FAILED" } })).toBe(
      MAX_FAILED_LOGINS,
    );
  });

  it("lets the user in after the 5 minutes are up and resets the counter", async () => {
    await makeUser();
    await failTimes(MAX_FAILED_LOGINS);

    const later = await attemptLogin(
      { username: "somchai", password: PASSWORD },
      at(LOGIN_LOCK_MS + 1),
    );

    expect(later.ok).toBe(true);
    expect(await prisma.loginThrottle.count()).toBe(0);
  });

  it("starts counting from zero after the wait (one more mistake does not re-lock)", async () => {
    await makeUser();
    await failTimes(MAX_FAILED_LOGINS);
    const after = at(LOGIN_LOCK_MS + 1);
    expect(await attemptLogin({ username: "somchai", password: "wrong" }, after)).toEqual({
      ok: false,
      reason: "INVALID",
    });
  });

  it("a successful login resets the failure counter", async () => {
    await makeUser();
    await failTimes(MAX_FAILED_LOGINS - 1);
    await attemptLogin({ username: "somchai", password: PASSWORD }, t0);
    await failTimes(MAX_FAILED_LOGINS - 1);
    expect(
      (await prisma.loginThrottle.findUniqueOrThrow({ where: { username: "somchai" } }))
        .failedCount,
    ).toBe(MAX_FAILED_LOGINS - 1);
  });

  it("throttles unknown usernames the same way, so throttling doesn't reveal which usernames exist", async () => {
    await failTimes(MAX_FAILED_LOGINS, "ghost");
    const next = await attemptLogin({ username: "ghost", password: "x" }, t0);
    expect(next).toMatchObject({ ok: false, reason: "THROTTLED" });
  });

  it("refuses a blocked user even with the right password", async () => {
    await makeUser({ status: "BLOCKED" });
    expect(await attemptLogin({ username: "somchai", password: PASSWORD }, t0)).toEqual({
      ok: false,
      reason: "BLOCKED",
    });
    expect(await prisma.session.count()).toBe(0);
  });

  it("refuses a deleted user like an unknown one", async () => {
    const user = await makeUser();
    await prisma.user.update({ where: { id: user.id }, data: { deletedAt: t0 } });
    expect(await attemptLogin({ username: "somchai", password: PASSWORD }, t0)).toEqual({
      ok: false,
      reason: "INVALID",
    });
  });

  it("never writes the password into the audit log", async () => {
    await makeUser();
    await attemptLogin({ username: "somchai", password: "my-secret-guess" }, t0);
    await attemptLogin({ username: "somchai", password: PASSWORD }, t0);
    const logs = JSON.stringify(await prisma.auditLog.findMany(), (_k, v) =>
      typeof v === "bigint" ? v.toString() : v,
    );
    expect(logs).not.toContain("my-secret-guess");
    expect(logs).not.toContain(PASSWORD);
  });
});

describe("validateSessionToken", () => {
  async function login() {
    await makeUser();
    const r = await attemptLogin({ username: "somchai", password: PASSWORD }, t0);
    if (!r.ok) throw new Error("login failed");
    return r;
  }

  it("accepts a fresh session", async () => {
    const { token, user } = await login();
    expect((await validateSessionToken(token, at(1000)))?.user.id).toBe(user.id);
  });

  it("stores only a hash of the token", async () => {
    const { token } = await login();
    const row = await prisma.session.findFirstOrThrow();
    expect(row.id).not.toBe(token);
  });

  it("kicks out a user who is blocked while their session is open (next request fails)", async () => {
    const { token, user } = await login();
    await prisma.user.update({ where: { id: user.id }, data: { status: "BLOCKED" } });

    expect(await validateSessionToken(token, at(1000))).toBeNull();
    expect(await prisma.session.count()).toBe(0);
  });

  it("kicks out a deleted user", async () => {
    const { token, user } = await login();
    await prisma.user.update({ where: { id: user.id }, data: { deletedAt: t0 } });
    expect(await validateSessionToken(token, at(1000))).toBeNull();
  });

  it("rejects an expired session", async () => {
    const { token } = await login();
    expect(await validateSessionToken(token, at(SESSION_TTL_MS + 1))).toBeNull();
  });

  it("rejects unknown or missing tokens", async () => {
    expect(await validateSessionToken("made-up-token", t0)).toBeNull();
    expect(await validateSessionToken(undefined, t0)).toBeNull();
  });
});
