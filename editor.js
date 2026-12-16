import { norm } from "./identity.js";
export function visibleTracks(ts, q, sortIndex) {
  const shown = ts.filter((t) => norm(t.title + " " + t.artist).includes(q));
  const cmp = [
    null,
    (a, b) => a.title.localeCompare(b.title),
    (a, b) => a.artist.localeCompare(b.artist),
    (a, b) => a.duration - b.duration,
    (a, b) => b.time - a.time,
  ][sortIndex];
  if (cmp) shown.sort(cmp);
  return shown;
}
