import os from "node:os";
import type { NextConfig } from "next";

// Let phones on the same Wi-Fi load dev-mode assets (next dev blocks unknown origins by default).
const lanIPs = Object.values(os.networkInterfaces())
  .flat()
  .filter((i) => i && i.family === "IPv4" && !i.internal)
  .map((i) => i!.address);

const nextConfig: NextConfig = {
  output: "standalone",
  // E2E builds into its own folder so it never fights a running staging server over files.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // File tracing copies sharp's .node binary but not the libvips DLL/.so next to it, so the
  // standalone build can't load sharp. Include the whole native folder for every route.
  outputFileTracingIncludes: {
    "/**": ["./node_modules/@img/*/lib/**/*"],
  },
  allowedDevOrigins: lanIPs,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
