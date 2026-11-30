// Create an HTTPS certificate for localhost + this machine's LAN IPs using mkcert.
// Phones on the same Wi-Fi can then open https://<LAN IP>:<port> once they trust the mkcert root CA.
// Re-run whenever the machine's IP changes.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { lanIPv4s } from "./lan-ips.mjs";

const dir = path.resolve("certs");
fs.mkdirSync(dir, { recursive: true });
const ips = lanIPv4s();
const names = ["localhost", "127.0.0.1", "::1", ...ips];

const res = spawnSync(
  "mkcert",
  ["-cert-file", path.join(dir, "cert.pem"), "-key-file", path.join(dir, "key.pem"), ...names],
  { stdio: "inherit" },
);
if (res.error) {
  console.error("mkcert not found. Install it first (see README section 3).");
  process.exit(1);
}
if (res.status !== 0) process.exit(res.status ?? 1);

const caroot = spawnSync("mkcert", ["-CAROOT"], { encoding: "utf8" }).stdout.trim();
console.log(`\nCertificate covers: ${names.join(", ")}`);
console.log(`Root CA for phones: ${path.join(caroot, "rootCA.pem")}`);
