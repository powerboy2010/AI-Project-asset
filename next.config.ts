import os from "node:os";
import type { NextConfig } from "next";

// Let phones on the same Wi-Fi load dev-mode assets (next dev blocks unknown origins by default).
const lanIPs = Object.values(os.networkInterfaces())
  .flat()
  .filter((i) => i && i.family === "IPv4" && !i.internal)
  .map((i) => i!.address);

const nextConfig: NextConfig = {
  output: "standalone",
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
