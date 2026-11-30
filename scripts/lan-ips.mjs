import os from "node:os";

/** IPv4 addresses of this machine on the local network (Wi-Fi / LAN), excluding loopback. */
export function lanIPv4s() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i && i.family === "IPv4" && !i.internal && !i.address.startsWith("169.254."))
    .map((i) => i.address);
}
