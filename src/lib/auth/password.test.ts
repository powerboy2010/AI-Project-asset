// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("stores an argon2id hash, never the plain text", async () => {
    const h = await hashPassword("s3cret-Pass");
    expect(h.startsWith("$argon2id$")).toBe(true);
    expect(h).not.toContain("s3cret-Pass");
  });

  it("verifies the right password and rejects a wrong one", async () => {
    const h = await hashPassword("s3cret-Pass");
    expect(await verifyPassword(h, "s3cret-Pass")).toBe(true);
    expect(await verifyPassword(h, "wrong")).toBe(false);
  });

  it("returns false for a malformed hash", async () => {
    expect(await verifyPassword("not-a-hash", "x")).toBe(false);
  });
});
