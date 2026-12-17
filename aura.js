// Local rendering only. The canvas never reads cover art or external fonts.
export const sizes = {
  Portrait: [1080, 1920],
  Square: [1080, 1080],
  Landscape: [1200, 630],
};
export function paintAura(c, a, x, y, r) {
  c.save();
  c.translate(x, y);
  let seed = a.seed;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const phase = rand() * Math.PI * 2;
  c.globalCompositeOperation = "screen";
  for (let i = 0; i < 3; i++) {
    const angle = phase + (2 * Math.PI * i) / 3;
    const u = r * 0.27 * Math.cos(angle),
      v = r * 0.27 * Math.sin(angle);
    const glow = c.createRadialGradient(u, v, 0, u, v, r * 0.92);
    glow.addColorStop(0, a.colors[i]);
    glow.addColorStop(1, "transparent");
    c.globalAlpha = 0.65;
    c.fillStyle = glow;
    c.fillRect(-r * 1.3, -r * 1.3, 2.6 * r, 2.6 * r);
  }
  for (let j = 0; j < 66; j++) {
    c.beginPath();
    for (let k = 0; k <= 288; k++) {
      const angle = (k * Math.PI) / 144;
      const d =
        r *
        (0.48 +
          j * 0.005 +
          0.14 * Math.cos(angle * a.loops + phase + j * 0.055) +
          0.08 * Math.sin(angle * 3 - phase + j * 0.04));
      c.lineTo(d * Math.cos(angle), d * Math.sin(angle));
    }
    c.closePath();
    c.globalAlpha = 0.23;
    c.lineWidth = Math.max(1, r * 0.003);
    c.strokeStyle = a.colors[Math.floor(j / 22)];
    c.stroke();
  }
  for (let j = 0; j < 100; j++) {
    const angle = rand() * Math.PI * 2,
      d = r * (0.22 + rand() * 0.92);
    c.globalAlpha = 0.3 + rand() * 0.7;
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(
      d * Math.cos(angle),
      d * Math.sin(angle),
      r * 0.005 * rand() + 0.6,
      0,
      Math.PI * 2,
    );
    c.fill();
  }
  c.restore();
}
export function artwork(a) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 480;
  canvas.role = "img";
  canvas.setAttribute("aria-label", a.name + " · " + a.reason);
  paintAura(canvas.getContext("2d"), a, 240, 240, 190);
  return canvas;
}
export function card({ size, type, period, aura, identity, stats }) {
  const canvas = document.createElement("canvas");
  const [w, h] = sizes[size];
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d"),
    wide = w > h,
    tall = h > w;
  c.fillStyle = "#101124";
  c.fillRect(0, 0, w, h);
  const margin = w * 0.067,
    unit = wide ? 38 : 50;
  if (aura)
    paintAura(
      c,
      aura,
      wide ? w * 0.755 : w * 0.5,
      wide ? h * 0.48 : tall ? h * 0.39 : h * 0.395,
      wide ? h * 0.39 : tall ? w * 0.38 : w * 0.23,
    );
  const line = (
    text,
    y,
    scale = 1,
    color = "#fbf9ff",
    width = w - 2 * margin,
  ) => {
    c.font = "600 " + unit * scale + "px system-ui";
    c.fillStyle = color;
    c.fillText(text, margin, y, width);
  };
  line("PlaylistBridge", h * 0.094, 0.76, "#b1e7df");
  line(type, h * 0.17, 1.16);
  const y = wide ? h * 0.32 : tall ? h * 0.68 : h * 0.707;
  const max = wide ? w * 0.43 : w - 2 * margin;
  line(
    type === "Music Aura"
      ? aura.name
      : type === "Listening Personality"
        ? identity.name
        : period,
    y,
    1.04,
    "#f2dbff",
    max,
  );
  if (type === "Music Aura" || type === "Listening Personality")
    line(period, y + unit * 0.85, 0.52, "#bfbbce", max);
  const base =
    y +
    unit *
      (type === "Music Aura" || type === "Listening Personality" ? 1.7 : 1);
  stats.forEach((s, i) => line(s, base + i * unit * 0.83, 0.62, "#fff", max));
  line("playlistbridge.netlify.app", h * 0.955, 0.53, "#b1e7df");
  return canvas;
}
export function png(canvas) {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(
              new File([blob], "playlistbridge-identity.png", {
                type: "image/png",
              }),
            )
          : reject(Error("PNG creation failed")),
      "image/png",
    ),
  );
}
