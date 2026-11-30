import path from "node:path";
import { defineConfig } from "vitest/config";

const alias = { "@": path.resolve(import.meta.dirname, "src") };

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          include: ["src/**/*.test.{ts,tsx}"],
          environment: "jsdom",
          setupFiles: ["tests/setup/jest-dom.ts"],
        },
      },
      {
        resolve: { alias },
        test: {
          name: "db",
          include: ["tests/db/**/*.test.ts"],
          globalSetup: ["tests/setup/migrate-test-db.ts"],
          environment: "node",
          setupFiles: ["tests/setup/load-test-env.ts"],
          // DB tests share one database, so run files one at a time.
          fileParallelism: false,
        },
      },
    ],
  },
});
