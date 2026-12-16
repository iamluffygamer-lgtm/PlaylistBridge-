export const validId = (id) =>
  typeof id === "string" && /^s_[\w-]{32}$/.test(id);
export const validToken = (t) => typeof t === "string" && /^[\w-]{43}$/.test(t);
export function secret() {
  return btoa(
    String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))),
  )
    .replaceAll("/", "_")
    .replaceAll("+", "-")
    .replace("=", "");
}
export function urlFor(meta) {
  if (!validId(meta.id)) throw Error("Invalid link");
  return location.origin + (meta.kind === "playlist" ? "/p/" : "/f/") + meta.id;
}
export async function api(
  route,
  {
    method = "GET",
    body = {},
    token,
    revision,
    next,
    key = crypto.randomUUID(),
    signal,
  } = {},
) {
  const headers = {};
  if (method !== "GET") {
    headers["Content-Type"] = "application/json";
    headers["Idempotency-Key"] = key;
    if (token) headers.Authorization = "Bearer " + token;
    if (revision) headers["If-Match"] = String(revision);
    if (next)
      headers["X-Next-Digest"] = Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", new TextEncoder().encode(next)),
        ),
        (n) => n.toString(16).padStart(2, "0"),
      ).join("");
  }
  const failure = "Cloud sharing unavailable. Check your connection and retry.";
  for (let attempt = 0; attempt < 2; attempt++) {
    let response, result;
    try {
      const timeout = AbortSignal.timeout(12000);
      response = await fetch("/api/" + route, {
        method,
        headers,
        body: method === "GET" ? undefined : JSON.stringify(body),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        redirect: "error",
        cache:
          method === "GET" && route.includes("/playlist/")
            ? "no-cache"
            : "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      result = await response.json();
    } catch {
      if (signal?.aborted) throw Error("Request cancelled.");
      if (!attempt) continue;
      throw Error(failure);
    }
    if (!response.ok) {
      const e = Error(
        {
          400: "Check the names and collection size.",
          401: "Management key missing.",
          403: "Management key invalid or rotated.",
          404: "Share not found.",
          409: "A newer revision exists. Reopen My Shares.",
          410: "This link has been revoked or deleted.",
          413: "This collection is too large.",
          429: "Too many requests. Try again in a minute.",
          507: "Sharing storage is full.",
        }[response.status] || failure,
      );
      e.status = response.status;
      throw e;
    }
    if (
      !result?.data ||
      typeof result.data !== "object" ||
      (result.data.id && !validId(result.data.id))
    )
      throw Error(failure);
    return result.data;
  }
}
export const engage = (id, event) =>
  api("share/" + id + "/engagement", { method: "POST", body: { event } }).catch(
    () => {},
  );
export const el = (tag, ...kids) => {
  const n = document.createElement(tag);
  n.append(...kids.filter((v) => v !== false && v != null));
  return n;
};
export function link(text, url) {
  const a = el("a", text);
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}
export function button(text, fn, status) {
  const b = el("button", text);
  b.type = "button";
  b.onclick = async () => {
    b.disabled = true;
    status.textContent = "Working…";
    try {
      await fn();
      if (status.textContent === "Working…") status.textContent = "";
    } catch (e) {
      status.textContent = e.message;
    } finally {
      b.disabled = false;
    }
  };
  return b;
}
function download(canvas, file) {
  const a = el("a");
  a.href = canvas.toDataURL();
  a.download = file + ".png";
  a.click();
}
export function shareLinks(meta) {
  const url = urlFor(meta),
    status = el("p"),
    wrap = el("section"),
    art = el("div");
  status.setAttribute("role", "status");
  wrap.className = "cloud";
  const btn = (name, fn) => button(name, fn, status);
  const share = () => engage(meta.id, "shares");
  wrap.append(
    link("Open shared page", url),
    el("p", url),
    btn("Copy link", async () => {
      await navigator.clipboard.writeText(url);
      status.textContent = "Copied";
      share();
    }),
    link("WhatsApp", "https://wa.me/?text=" + encodeURIComponent(url)),
  );
  if (navigator.share)
    wrap.append(
      btn("Share on device", async () => {
        await navigator.share({ title: meta.name, url });
        share();
      }),
    );
  wrap.append(
    btn("QR code & social card", async () => {
      const { default: qrcode } = await import("./qr.mjs");
      const qr = qrcode(0, "M");
      qr.addData(url);
      qr.make();
      const size = qr.getModuleCount(),
        image = el("canvas");
      image.width = image.height = (size + 8) * 12;
      const ctx = image.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, image.width, image.height);
      ctx.fillStyle = "#101022";
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++)
          if (qr.isDark(y, x)) ctx.fillRect(48 + x * 12, 48 + y * 12, 12, 12);
      const card = el("canvas");
      card.width = 1080;
      card.height = 1350;
      const c = card.getContext("2d"),
        g = c.createLinearGradient(0, 0, 1080, 1350);
      g.addColorStop(0, "#6537cd");
      g.addColorStop(1, "#120f25");
      c.fillStyle = g;
      c.fillRect(0, 0, 1080, 1350);
      c.fillStyle = "white";
      c.font = "bold 44px system-ui";
      c.fillText("♫  PlaylistBridge", 80, 120);
      c.font = "bold 80px system-ui";
      c.fillText(meta.name, 80, 315, 920);
      c.font = "38px system-ui";
      c.fillText(
        meta.playlistCount + " playlists   /   " + meta.trackCount + " tracks",
        80,
        405,
      );
      c.imageSmoothingEnabled = false;
      c.drawImage(image, 80, 540, 540, 540);
      c.font = "32px system-ui";
      c.fillText(url, 80, 1230, 920);
      image.setAttribute("aria-label", "QR code for " + meta.name);
      card.setAttribute("aria-label", "Sharing card for " + meta.name);
      art.replaceChildren(
        el(
          "div",
          image,
          btn("Download QR", () => download(image, "PlaylistBridge-QR")),
        ),
        el(
          "div",
          card,
          btn("Download card", () => download(card, "PlaylistBridge-card")),
        ),
      );
    }),
    status,
    art,
  );
  return wrap;
}
