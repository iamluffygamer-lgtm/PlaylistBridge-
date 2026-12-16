import { handler, isId } from "./cloud.mjs";
import { configuration } from "./environment.mjs";
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export async function page(event, id) {
  const result = isId(id)
    ? await handler({
        ...event,
        httpMethod: "GET",
        path: "/api/share/" + id,
        queryStringParameters: {},
      })
    : { statusCode: 404, body: '{"error":"MISSING"}' };
  const { data, error } = JSON.parse(result.body);
  const origin = data ? configuration().origin : "";
  const url = data
    ? origin + (data.kind === "playlist" ? "/p/" : "/f/") + id
    : "";
  const title = escape(data?.name || "Shared music");
  const message =
    {
      MISSING: "Invalid or expired link.",
      REVOKED: "Sharing has been revoked.",
      DELETED: "This collection was deleted.",
    }[error] || "Sharing unavailable. Try again later.";
  const description = escape(
    data?.publicDescription ||
      (data ? data.trackCount + " tracks on PlaylistBridge" : message),
  );
  const index = data?.visibility === "public";
  const metadata = data
    ? '<link rel="canonical" href="' +
      url +
      '"><meta property="og:url" content="' +
      url +
      '"><meta property="og:image" content="' +
      origin +
      '/android-chrome-512x512.png">'
    : "";
  return {
    statusCode: result.statusCode,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": index ? "index, follow" : "noindex, nofollow",
      "Content-Security-Policy":
        "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; img-src 'self' blob: data:",
    },
    body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="${index ? "index,follow" : "noindex,nofollow"}"><title>${title} · PlaylistBridge</title><meta property="og:title" content="${title}"><meta name="description" content="${description}"><meta property="og:description" content="${description}">${metadata}<link rel="stylesheet" href="/sharing.css"></head><body class="sharedPage"><main class="cloud"><a href="/">♫ PlaylistBridge</a><h1>${title}</h1><p>${description}</p>${data ? '<div role="status" id="shared" data-id="' + id + '">Loading collection…</div><script type="module" src="/landing.js"></script>' : ""}</main></body></html>`,
  };
}
