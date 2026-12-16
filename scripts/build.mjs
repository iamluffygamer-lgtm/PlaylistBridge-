// Publish only tracked static assets. No SDK, server code, tests or environment files.
import { mkdir, copyFile, readdir, readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
const tracked = execFileSync("git", ["ls-files", "-z"], {
  encoding: "utf8",
}).split("\0");
const files = tracked.filter(
  (f) =>
    !f.includes("/") &&
    !f.startsWith(".") &&
    (/\.(?:html|js|css|png|ico|webmanifest)$/.test(f) ||
      [
        "qr.mjs",
        "sitemap.xml",
        "robots.txt",
        "llms.txt",
        "_redirects",
      ].includes(f)),
);
await mkdir("dist", { recursive: true });
for (const f of await readdir("dist"))
  if (!files.includes(f))
    throw Error("Unexpected file in dist. Build from a clean checkout.");
for (const f of files) await copyFile(f, "dist/" + f);
for (const match of (await readFile("sw.js", "utf8")).matchAll(
  /"\/([^"]+)"/g,
)) {
  if (!files.includes(match[1])) throw Error("Missing shell asset " + match[1]);
}
console.log("Prepared", files.length, "public assets");
