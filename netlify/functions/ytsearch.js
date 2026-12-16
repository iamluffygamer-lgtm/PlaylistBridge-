import { guard } from "../lib/guard.mjs";
const INVIDIOUS_INSTANCES = [
  "https://inv.nadeko.net",
  "https://invidious.privacyredirect.com",
  "https://yt.artemislena.eu",
];

function response(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
    body: JSON.stringify(body),
  };
}
export async function handler(event) {
  const denied = guard(event, 30);
  if (denied) return denied;
  let query;
  try {
    query = JSON.parse(event.body).query;
  } catch {}
  if (typeof query !== "string" || !query.trim() || query.length > 1025)
    return response(400, { error: "Invalid query" });
  const term = encodeURIComponent(query.trim() + " official audio");
  for (const instance of INVIDIOUS_INSTANCES) {
    try {
      const result = await fetch(
        instance +
          "/api/v1/search?q=" +
          term +
          "&type=video&fields=videoId,title,lengthSeconds",
        { signal: AbortSignal.timeout(1800), redirect: "error" },
      );
      if (!result.ok) continue;
      const rows = await result.json();
      if (!Array.isArray(rows)) continue;
      const video = rows.find(
        (row) =>
          typeof row?.videoId === "string" && /^[\w-]{11}$/.test(row.videoId),
      );
      if (video)
        return response(200, {
          videoId: video.videoId,
          title:
            typeof video.title === "string"
              ? video.title.slice(0, 512)
              : undefined,
          duration: Number.isFinite(video.lengthSeconds)
            ? video.lengthSeconds
            : undefined,
          source: "invidious",
        });
    } catch {
      // Try the next instance after network, timeout or parsing failures.
    }
  }
  try {
    const result = await fetch(
      "https://www.youtube.com/results?search_query=" + term,
      {
        headers: { "Accept-Language": "en-US,en;q=0.9" },
        signal: AbortSignal.timeout(3000),
        redirect: "error",
      },
    );
    if (result.ok) {
      const html = await result.text();
      const match = html.match(/"videoId"\s*:\s*"([\w-]{11})"/);
      if (match) return response(200, { videoId: match[1], source: "scrape" });
      if (html.includes("ytInitialData"))
        return response(404, { error: "No matching video" });
    }
  } catch {}
  return response(503, { error: "Video search unavailable" });
}
