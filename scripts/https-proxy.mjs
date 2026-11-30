// Minimal HTTPS reverse proxy: TLS on the outside, plain HTTP to the app inside.
// Mirrors how IIS will sit in front of Node on Windows Server (step 9).
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import path from "node:path";

export function startHttpsProxy({ listenPort, targetPort, certDir = "certs" }) {
  const key = path.resolve(certDir, "key.pem");
  const cert = path.resolve(certDir, "cert.pem");
  if (!fs.existsSync(key) || !fs.existsSync(cert)) {
    throw new Error("Missing certs/cert.pem or certs/key.pem. Run: npm run cert");
  }

  const server = https.createServer(
    { key: fs.readFileSync(key), cert: fs.readFileSync(cert) },
    (req, res) => {
      const headers = {
        ...req.headers,
        "x-forwarded-for": req.socket.remoteAddress ?? "",
        "x-forwarded-proto": "https",
        "x-forwarded-host": req.headers.host ?? "",
      };
      const upstream = http.request(
        { host: "127.0.0.1", port: targetPort, method: req.method, path: req.url, headers },
        (up) => {
          res.writeHead(up.statusCode ?? 502, up.headers);
          up.pipe(res);
        },
      );
      upstream.on("error", () => {
        if (!res.headersSent) res.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
        res.end("Upstream app is not responding yet.");
      });
      req.pipe(upstream);
    },
  );
  server.listen(listenPort, "0.0.0.0");
  return server;
}
