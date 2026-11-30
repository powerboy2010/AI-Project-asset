// Vitest globalSetup for the "db" project: bring asset_test up to the latest migration once per run.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { config } from "dotenv";

export default function setup() {
  const parsed = config({ path: ".env.test", quiet: true, processEnv: {} }).parsed;
  const url = parsed?.DATABASE_URL ?? "";
  if (!/\/asset_test(\?|$)/.test(url)) {
    throw new Error("Refusing to migrate: DATABASE_URL in .env.test must point to asset_test.");
  }
  const cli = path.resolve("node_modules/prisma/build/index.js");
  const res = spawnSync(process.execPath, [cli, "migrate", "deploy"], {
    env: { ...process.env, ...parsed },
    encoding: "utf8",
  });
  if (res.status !== 0) {
    throw new Error(`prisma migrate deploy failed on asset_test:\n${res.stdout}\n${res.stderr}`);
  }
}
