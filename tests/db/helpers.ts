import { prisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";

/** Empty every application table in asset_test (keeps the migrations table). */
export async function resetDatabase() {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

export function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

/** Resolve a promise expected to fail and return the error (null if it succeeded). */
export async function errorOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => null,
    (e: unknown) => e,
  );
}

/** Minimum rows an Asset needs: a type, a status and a creator. */
export async function createAssetFixtures() {
  const type = await prisma.assetType.create({ data: { name: "Notebook" } });
  const status = await prisma.assetStatus.create({
    data: { name: "In use", systemMeaning: "IN_USE" },
  });
  const user = await prisma.user.create({
    data: { username: "tester", fullName: "Tester", role: "ADMIN" },
  });
  return { assetTypeId: type.id, statusId: status.id, createdById: user.id };
}
