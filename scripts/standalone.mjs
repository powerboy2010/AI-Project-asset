// Build and run the Next.js standalone server (production mode), shared by staging and E2E.
// distDir defaults to ".next"; E2E uses ".next-e2e" so it can run while staging is up.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/** next build, then copy the static assets the standalone output leaves out (like the real deploy). */
export function buildStandalone(distDir = ".next") {
  const nextCli = path.resolve("node_modules/next/dist/bin/next");
  const build = spawnSync(process.execPath, [nextCli, "build"], {
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "production", NEXT_DIST_DIR: distDir },
  });
  if (build.status !== 0) process.exit(build.status ?? 1);

  const out = path.resolve(distDir, "standalone");
  if (fs.existsSync("public")) fs.cpSync("public", path.join(out, "public"), { recursive: true });
  fs.cpSync(path.join(distDir, "static"), path.join(out, distDir, "static"), { recursive: true });

  // next build copies this machine's .env* (DB password, secrets) into the output. Remove them:
  // each environment supplies its own variables (staging/E2E via with-env, the server via its own config).
  for (const f of fs.readdirSync(out)) {
    if (f.startsWith(".env")) fs.rmSync(path.join(out, f));
  }
}

/** Start <distDir>/standalone/server.js with the current env. Returns the child process. */
export function startStandalone({
  port,
  hostname = "127.0.0.1",
  stdio = "inherit",
  distDir = ".next",
}) {
  const server = path.resolve(distDir, "standalone", "server.js");
  if (!fs.existsSync(server)) {
    console.error("No standalone build found. Run without --no-build first.");
    process.exit(1);
  }
  return spawn(process.execPath, [server], {
    stdio,
    env: { ...process.env, NODE_ENV: "production", PORT: String(port), HOSTNAME: hostname },
  });
}
