// Create the local databases (asset_dev, asset_test, asset_staging) if they don't exist.
// Uses the postgres credentials from .env; never prints the password.
import pg from "pg";
import { config } from "dotenv";

config({ path: ".env", quiet: true });
const url = new URL(process.env.DATABASE_URL ?? "");
if (!url.password || url.password === "CHANGE_ME") {
  console.error("Set the postgres password in DATABASE_URL in .env first.");
  process.exit(1);
}
url.pathname = "/postgres";
url.search = "";

const client = new pg.Client({ connectionString: url.toString() });
await client.connect();
for (const name of ["asset_dev", "asset_test", "asset_staging"]) {
  const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
  if (rowCount) {
    console.log(`= ${name} already exists`);
  } else {
    await client.query(`CREATE DATABASE "${name}"`);
    console.log(`+ created ${name}`);
  }
}
await client.end();
