// Drop and recreate the database from DATABASE_URL, apply all migrations, then seed.
// Only allowed on the local databases so it can never wipe a real server by mistake.
import { spawnSync } from "node:child_process";
import path from "node:path";

const ALLOWED = ["asset_dev", "asset_test", "asset_staging"];
const url = new URL(process.env.DATABASE_URL ?? "postgresql://invalid");
const db = url.pathname.replace(/^\//, "");
const host = url.hostname;

if (!ALLOWED.includes(db) || !["localhost", "127.0.0.1", "::1"].includes(host)) {
  console.error(
    `Refusing to reset "${db}" on "${host}". Allowed: ${ALLOWED.join(", ")} on localhost.`,
  );
  process.exit(1);
}

console.log(`Resetting ${db} on ${host} ...`);
const prismaCli = path.resolve("node_modules/prisma/build/index.js");
const res = spawnSync(process.execPath, [prismaCli, "migrate", "reset", "--force"], {
  stdio: "inherit",
});
process.exit(res.status ?? 1);
