import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/config";
import { DEFAULT_ASSET_TYPES, seedAdminFromEnv, seedBase } from "../../prisma/seed-data";
import { resetDatabase } from "./helpers";

const admin = { username: "Admin", password: "first-admin-pass", fullName: "ผู้ดูแลระบบ" };

afterAll(async () => {
  await prisma.$disconnect();
});

describe("seedBase", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("creates the 4 system statuses and the default asset types", async () => {
    await seedBase(prisma);
    const meanings = (await prisma.assetStatus.findMany()).map((s) => s.systemMeaning).sort();
    expect(meanings).toEqual(["BROKEN", "IN_USE", "REJECT", "SPARE"]);
    expect(await prisma.assetType.count()).toBe(DEFAULT_ASSET_TYPES.length);
  });

  it("is safe to run twice and keeps a renamed status name", async () => {
    await seedBase(prisma, admin);
    await prisma.assetStatus.update({
      where: { systemMeaning: "IN_USE" },
      data: { name: "ใช้งานอยู่" },
    });

    const second = await seedBase(prisma, admin);

    expect(second.adminCreated).toBe(false);
    expect(await prisma.assetStatus.count()).toBe(4);
    expect(await prisma.user.count()).toBe(1);
    const inUse = await prisma.assetStatus.findUniqueOrThrow({
      where: { systemMeaning: "IN_USE" },
    });
    expect(inUse.name).toBe("ใช้งานอยู่");
  });

  it("creates the first admin with a hashed password, lower-cased username and an audit entry", async () => {
    const { adminCreated } = await seedBase(prisma, admin);
    expect(adminCreated).toBe(true);

    const user = await prisma.user.findFirstOrThrow({ where: { username: "admin" } });
    expect(user.role).toBe("ADMIN");
    expect(user.passwordHash).not.toContain(admin.password);
    expect(await verifyPassword(user.passwordHash!, admin.password)).toBe(true);

    const log = await prisma.auditLog.findFirstOrThrow({ where: { entityId: user.id } });
    expect(log.action).toBe("CREATE");
    expect(JSON.stringify(log.after)).not.toContain(admin.password);
  });
});

describe("seedAdminFromEnv", () => {
  it("skips when not configured or left as CHANGE_ME", () => {
    expect(seedAdminFromEnv({})).toBeUndefined();
    expect(
      seedAdminFromEnv({ SEED_ADMIN_USERNAME: "admin", SEED_ADMIN_PASSWORD: "CHANGE_ME" }),
    ).toBeUndefined();
  });

  it("rejects a short password", () => {
    expect(() =>
      seedAdminFromEnv({ SEED_ADMIN_USERNAME: "admin", SEED_ADMIN_PASSWORD: "short" }),
    ).toThrow(String(MIN_PASSWORD_LENGTH));
  });
});
