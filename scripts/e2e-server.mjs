// Server for Playwright: production build on http://127.0.0.1:E2E_PORT using asset_test (.env.test).
// Set E2E_SKIP_BUILD=1 to reuse the last build.
import { buildStandalone, startStandalone } from "./standalone.mjs";

if (!/\/asset_test(\?|$)/.test(process.env.DATABASE_URL ?? "")) {
  console.error("E2E must run against asset_test (check .env.test).");
  process.exit(1);
}
const DIST = ".next-e2e";
if (!process.env.E2E_SKIP_BUILD) buildStandalone(DIST);

const app = startStandalone({ port: Number(process.env.E2E_PORT ?? 3100), distDir: DIST });
const stop = () => {
  app.kill();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
app.on("exit", (code) => process.exit(code ?? 0));
