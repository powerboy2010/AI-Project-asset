import fs from "node:fs";
import path from "node:path";
import { config } from "dotenv";

// Integration tests always use .env.test (database asset_test), never .env.
const file = path.resolve(process.cwd(), ".env.test");
if (!fs.existsSync(file)) {
  throw new Error(
    "Missing .env.test - copy .env.test.example to .env.test and set the postgres password.",
  );
}
config({ path: file, override: true, quiet: true });

if (!/\/asset_test(\?|$)/.test(process.env.DATABASE_URL ?? "")) {
  throw new Error(
    "Refusing to run DB tests: DATABASE_URL in .env.test must point to the asset_test database.",
  );
}
