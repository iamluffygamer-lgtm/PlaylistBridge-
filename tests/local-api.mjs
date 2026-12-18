// Loopback fixture for browser integration. Serve only static frontend assets.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { handler } from "../netlify/functions/cloud.mjs";
import share from "../netlify/functions/share.js";
import { configuration } from "../netlify/lib/environment.mjs";
const cfg = configuration();
if (!cfg.local) throw Error("Demo project required");
http
  .createServer(async (req, res) => {
    try {
      const u = new URL(req.url, cfg.origin);
      const path = u.pathname;
      if (path.startsWith("/api/") || /^\/[pf]\//.test(path)) {
        let body = "";
        for await (const chunk of req) body += chunk;
        const event = {
          httpMethod: req.method,
          path,
          headers: { ...req.headers, "x-nf-client-connection-ip": "browser" },
          queryStringParameters: Object.fromEntries(u.searchParams),
          body,
        };
        const result = await (
          path.startsWith("/api/") ? handler : share.handler
        )(event);
        res.writeHead(result.statusCode, result.headers);
        res.end(
          result.isBase64Encoded
            ? Buffer.from(result.body, "base64")
            : result.body,
        );
        return;
      }
      const file = path === "/" ? "index.html" : path.slice(1);
      if (!/^[a-zA-Z0-9_-]+\.(js|mjs|css|html|png|ico|webmanifest)$/.test(file))
        throw Error();
      const type = file.split(".").at(-1);
      const data = await readFile(file);
      res.writeHead(200, {
        "Content-Type":
          {
            js: "text/javascript",
            mjs: "text/javascript",
            css: "text/css",
            html: "text/html",
            png: "image/png",
          }[type] || "application/octet-stream",
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  })
  .listen(Number(new URL(cfg.origin).port), "127.0.0.1", () =>
    console.log("ready"),
  );
