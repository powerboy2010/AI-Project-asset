import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { createAssetFixtures, errorOf, isUniqueViolation, resetDatabase } from "./helpers";

async function expectUniqueViolation(promise: Promise<unknown>) {
  const err = await errorOf(promise);
  expect(err, "expected a unique constraint violation").not.toBeNull();
  expect(isUniqueViolation(err)).toBe(true);
}

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Asset number uniqueness (only among non-deleted rows)", () => {
  let base: Awaited<ReturnType<typeof createAssetFixtures>>;

  beforeEach(async () => {
    await resetDatabase();
    base = await createAssetFixtures();
  });

  const fields = [
    { field: "itNo", value: "IT-0001" },
    { field: "serialNo", value: "SN-ABC-123" },
    { field: "accountNo", value: "ACC-2026-001" },
  ] as const;

  for (const { field, value } of fields) {
    it(`rejects a duplicate ${field} on an active asset`, async () => {
      await prisma.asset.create({ data: { ...base, itNo: "IT-A", [field]: value } });
      await expectUniqueViolation(
        prisma.asset.create({ data: { ...base, itNo: "IT-B", [field]: value } }),
      );
    });

    it(`allows reusing the ${field} of a soft-deleted asset`, async () => {
      const old = await prisma.asset.create({ data: { ...base, itNo: "IT-A", [field]: value } });
      await prisma.asset.update({ where: { id: old.id }, data: { deletedAt: new Date() } });

      const reused = await prisma.asset.create({
        data: { ...base, itNo: "IT-B", [field]: value },
      });
      expect(reused[field]).toBe(value);
    });
  }

  it("allows many assets without a serial or account number", async () => {
    await prisma.asset.create({ data: { ...base, itNo: "IT-1" } });
    await prisma.asset.create({ data: { ...base, itNo: "IT-2" } });
    expect(await prisma.asset.count()).toBe(2);
  });

  it("blocks restoring a deleted asset whose number is now used by an active one", async () => {
    const a = await prisma.asset.create({ data: { ...base, itNo: "IT-X" } });
    await prisma.asset.update({ where: { id: a.id }, data: { deletedAt: new Date() } });
    await prisma.asset.create({ data: { ...base, itNo: "IT-X" } });

    await expectUniqueViolation(
      prisma.asset.update({ where: { id: a.id }, data: { deletedAt: null } }),
    );
  });
});

describe("User username uniqueness", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("rejects a duplicate active username and allows reuse after soft delete", async () => {
    const u = await prisma.user.create({ data: { username: "somchai", fullName: "Somchai" } });
    await expectUniqueViolation(
      prisma.user.create({ data: { username: "somchai", fullName: "Other" } }),
    );

    await prisma.user.update({ where: { id: u.id }, data: { deletedAt: new Date() } });
    const again = await prisma.user.create({ data: { username: "somchai", fullName: "New" } });
    expect(again.id).not.toBe(u.id);
  });
});
