// npm run staging: build like production and serve over HTTPS on the LAN.
//   phone / PC  --https:STAGING_PORT-->  proxy  --http:127.0.0.1:APP_PORT-->  standalone server.js
// Env comes from .env.staging (loaded by scripts/with-env.mjs).
import { startHttpsProxy } from "./https-proxy.mjs";
import { lanIPv4s } from "./lan-ips.mjs";
import { buildStandalone, startStandalone } from "./standalone.mjs";

const HTTPS_PORT = Number(process.env.STAGING_PORT ?? 3443);
const APP_PORT = Number(process.env.STAGING_APP_PORT ?? 3001);

if (!/\/asset_staging(\?|$)/.test(process.env.DATABASE_URL ?? "")) {
  console.error("DATABASE_URL must point to asset_staging (check .env.staging).");
  process.exit(1);
}

if (!process.argv.includes("--no-build")) buildStandalone();

const app = startStandalone({ port: APP_PORT });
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
