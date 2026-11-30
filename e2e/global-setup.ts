import { spawnSync } from "node:child_process";
import path from "node:path";
import { hashPassword } from "../src/lib/auth/password";
import { seedBase } from "../prisma/seed-data";
import { e2eDb } from "./db";
import { E2E_ADMIN, E2E_USER } from "./fixtures";

/** Fresh asset_test for every E2E run: migrate, wipe, seed base data and the two test accounts. */
export default async function globalSetup() {
  const cli = path.resolve("node_modules/prisma/build/index.js");
  const migrate = spawnSync(process.execPath, [cli, "migrate", "deploy"], { encoding: "utf8" });
  if (migrate.status !== 0) throw new Error(`migrate deploy failed:\n${migrate.stderr}`);

  const db = e2eDb();
  try {
    const tables = await db.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
    if (tables.length) {
      const list = tables.map((t) => `"public"."${t.tablename}"`).join(", ");
      await db.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
    }
    await seedBase(db);
    await db.user.create({
      data: {
        username: E2E_ADMIN.username,
        fullName: E2E_ADMIN.fullName,
        role: "ADMIN",
        passwordHash: await hashPassword(E2E_ADMIN.password),
      },
    });
    await db.user.create({
      data: {
        username: E2E_USER.username,
        fullName: E2E_USER.fullName,
        role: "USER",
        passwordHash: await hashPassword(E2E_USER.password),
      },
    });
  } finally {
    await db.$disconnect();
  }
}
