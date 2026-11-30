// Run a command with variables loaded from a specific env file.
// Usage: node scripts/with-env.mjs .env.staging -- <command> [args...]
// Works the same on Windows and macOS (no cross-env / shell syntax needed).
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { config } from "dotenv";

const [envFile, sep, cmd, ...args] = process.argv.slice(2);
if (!envFile || sep !== "--" || !cmd) {
  console.error("Usage: node scripts/with-env.mjs <env-file> -- <command> [args...]");
  process.exit(1);
}
const file = path.resolve(envFile);
if (!fs.existsSync(file)) {
  console.error(`Missing ${envFile}. Copy ${envFile}.example (or .env.example) and fill it in.`);
  process.exit(1);
}
config({ path: file, override: true, quiet: true });

// "node" runs directly; anything else (e.g. npx) needs a shell on Windows to find .cmd shims.
const child =
  cmd === "node"
    ? spawn(process.execPath, args, { stdio: "inherit" })
    : spawn([cmd, ...args].join(" "), { stdio: "inherit", shell: true });
child.on("exit", (code, signal) => process.exit(signal ? 1 : (code ?? 0)));
