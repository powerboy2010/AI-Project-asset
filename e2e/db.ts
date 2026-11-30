import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

/** Direct DB access for E2E setup/assertions (asset_test only - loaded from .env.test). */
export function e2eDb() {
  const url = process.env.DATABASE_URL ?? "";
  if (!/\/asset_test(\?|$)/.test(url)) throw new Error("E2E DB must be asset_test");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}
