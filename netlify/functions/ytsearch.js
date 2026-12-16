import { guard } from "../lib/guard.mjs";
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
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return response(503, { error: "Video search unavailable" });
  try {
    const params = new URLSearchParams({
      part: "id",
      type: "video",
      q: query,
      videoEmbeddable: "true",
      videoSyndicated: "true",
      maxResults: "1",
    });
    const result = await fetch(
      "https://www.googleapis.com/youtube/v3/search?" + params,
      {
        headers: { "X-Goog-Api-Key": key },
        signal: AbortSignal.timeout(6000),
        redirect: "error",
      },
    );
    if (result.ok) {
      const videoId = (await result.json()).items?.[0]?.id?.videoId;
      if (/^[\w-]{11}$/.test(videoId || "")) return response(200, { videoId });
      return response(404, { error: "No matching video" });
    }
  } catch {}
  return response(503, { error: "Video search unavailable" });
}
