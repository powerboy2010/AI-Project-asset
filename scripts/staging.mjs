// npm run staging: build like production and serve over HTTPS on the LAN.
//   phone / PC  --https:STAGING_PORT-->  proxy  --http:127.0.0.1:APP_PORT-->  standalone server.js
// Env comes from .env.staging (loaded by scripts/with-env.mjs).
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { startHttpsProxy } from "./https-proxy.mjs";
import { lanIPv4s } from "./lan-ips.mjs";

const HTTPS_PORT = Number(process.env.STAGING_PORT ?? 3443);
const APP_PORT = Number(process.env.STAGING_APP_PORT ?? 3001);
const skipBuild = process.argv.includes("--no-build");

if (!/\/asset_staging(\?|$)/.test(process.env.DATABASE_URL ?? "")) {
  console.error("DATABASE_URL must point to asset_staging (check .env.staging).");
  process.exit(1);
}

if (!skipBuild) {
  const nextCli = path.resolve("node_modules/next/dist/bin/next");
  const build = spawnSync(process.execPath, [nextCli, "build"], {
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "production" },
  });
  if (build.status !== 0) process.exit(build.status ?? 1);

  // standalone output does not include static assets; copy them like the real deploy will.
  const out = path.resolve(".next/standalone");
  fs.cpSync("public", path.join(out, "public"), { recursive: true });
  fs.cpSync(".next/static", path.join(out, ".next/static"), { recursive: true });
}

const app = spawn(process.execPath, [path.resolve(".next/standalone/server.js")], {
  stdio: "inherit",
  env: { ...process.env, NODE_ENV: "production", PORT: String(APP_PORT), HOSTNAME: "127.0.0.1" },
});
const proxy = startHttpsProxy({ listenPort: HTTPS_PORT, targetPort: APP_PORT });

console.log("\nStaging server (production build) is running:");
console.log(`  https://localhost:${HTTPS_PORT}`);
for (const ip of lanIPv4s())
  console.log(`  https://${ip}:${HTTPS_PORT}   <- open this on the phone`);
console.log("Press Ctrl+C to stop.\n");

const stop = () => {
  proxy.close();
  app.kill();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
app.on("exit", (code) => {
  proxy.close();
  process.exit(code ?? 0);
});
