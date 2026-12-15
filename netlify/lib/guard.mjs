// Per warm instance. Configure an edge-wide quota before a public rollout.
const windows = new Map();
export function guard(event, limit = 90) {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Use POST" };
  if (typeof event.body !== "string" || event.body.length > 16384)
    return { statusCode: 413, body: "Invalid body" };
  const ip = event.headers?.["x-nf-client-connection-ip"] || "unknown";
  const now = Date.now();
  if (windows.size >= 4096)
    for (const [k, v] of windows) if (now >= v.end) windows.delete(k);
  let bucket = windows.get(ip);
  if (!bucket || now >= bucket.end) {
    if (windows.size >= 4096) return { statusCode: 429, body: "Busy" };
    bucket = { end: now + 60000, count: 0 };
    windows.set(ip, bucket);
  }
  if (++bucket.count > limit)
    return { statusCode: 429, body: "Try again later" };
}
