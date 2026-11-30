import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  createReference,
  deleteReference,
  listReference,
  renameReference,
} from "@/lib/reference/service";
import { createAsset, deleteAsset } from "@/lib/assets/service";
import { ServiceError, type Actor } from "@/lib/service-error";
import { seedBase } from "../../prisma/seed-data";
import { errorOf, resetDatabase } from "./helpers";

let admin: Actor;
let normal: Actor;

async function expectServiceError(promise: Promise<unknown>, code: ServiceError["code"]) {
  const err = await errorOf(promise);
  expect(err).toBeInstanceOf(ServiceError);
  expect((err as ServiceError).code).toBe(code);
}

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await resetDatabase();
  await seedBase(prisma);
  admin = await prisma.user.create({ data: { username: "admin", fullName: "A", role: "ADMIN" } });
  normal = await prisma.user.create({ data: { username: "u", fullName: "U", role: "USER" } });
});

async function makeAsset(departmentId: number) {
  const type = await prisma.assetType.findFirstOrThrow();
  const status = await prisma.assetStatus.findFirstOrThrow();
  return createAsset(admin, {
    itNo: `IT-${Math.random()}`,
    assetTypeId: type.id,
    statusId: status.id,
    departmentId,
  });
}

describe("reference data", () => {
  it("creates, renames (with audit) and refuses duplicates", async () => {
    const dept = await createReference(admin, "department", "  Finance   Team ");
    expect(dept.name).toBe("Finance Team");
    await expectServiceError(createReference(admin, "department", "Finance Team"), "CONFLICT");

    await renameReference(admin, "department", dept.id, "Accounting");
    const log = await prisma.auditLog.findFirstOrThrow({
      where: { entity: "Department", action: "UPDATE" },
    });
    expect(log.before).toEqual({ name: "Finance Team" });
    expect(log.after).toEqual({ name: "Accounting" });
  });

  it("counts active assets per value", async () => {
    const dept = await createReference(admin, "department", "IT");
    await makeAsset(dept.id);
    const gone = await makeAsset(dept.id);
    await deleteAsset(admin, gone.id);
    const row = (await listReference("department")).find((r) => r.id === dept.id);
    expect(row?.assetCount).toBe(1);
  });

  it("refuses to delete a value still used by an asset, even a deleted one", async () => {
    const dept = await createReference(admin, "department", "IT");
    const a = await makeAsset(dept.id);
    await expectServiceError(deleteReference(admin, "department", dept.id), "CONFLICT");
    await deleteAsset(admin, a.id);
    await expectServiceError(deleteReference(admin, "department", dept.id), "CONFLICT");
  });

  it("refuses to delete a department still assigned to a user", async () => {
    const dept = await createReference(admin, "department", "HR");
    await prisma.user.update({ where: { id: normal.id }, data: { departmentId: dept.id } });
    await expectServiceError(deleteReference(admin, "department", dept.id), "CONFLICT");
  });

  it("deletes an unused value and logs it", async () => {
    const brand = await createReference(admin, "brand", "Acme");
    await deleteReference(admin, "brand", brand.id);
    expect(await prisma.brand.count({ where: { id: brand.id } })).toBe(0);
    expect(await prisma.auditLog.count({ where: { entity: "Brand", action: "DELETE" } })).toBe(1);
  });

  it("statuses can only be renamed", async () => {
    const status = await prisma.assetStatus.findFirstOrThrow({ where: { systemMeaning: "SPARE" } });
    await expectServiceError(createReference(admin, "assetStatus", "Lost"), "INVALID");
    await expectServiceError(deleteReference(admin, "assetStatus", status.id), "INVALID");
    await renameReference(admin, "assetStatus", status.id, "สำรอง");
    expect((await prisma.assetStatus.findUniqueOrThrow({ where: { id: status.id } })).name).toBe(
      "สำรอง",
    );
  });

  it("normal users cannot change reference data", async () => {
    await expectServiceError(createReference(normal, "brand", "X"), "FORBIDDEN");
    const brand = await createReference(admin, "brand", "Y");
    await expectServiceError(renameReference(normal, "brand", brand.id, "Z"), "FORBIDDEN");
    await expectServiceError(deleteReference(normal, "brand", brand.id), "FORBIDDEN");
  });
});
