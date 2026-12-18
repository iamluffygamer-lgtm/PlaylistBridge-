// Wire v2 omits repeated field names. Only projected, authorized views enter this codec.
const tuple = (t) => [
  t.id,
  t.title,
  t.artist,
  t.by,
  t.recordingVersion || "",
  t.isrc || "",
  +t.pending,
  t.votes,
  +t.voted,
];
function unpack([
  id,
  title,
  artist,
  by,
  recordingVersion,
  isrc,
  pending,
  votes,
  voted,
]) {
  return {
    id,
    title,
    artist,
    by,
    recordingVersion,
    isrc,
    pending: !!pending,
    votes,
    voted: !!voted,
  };
}
export const pageSize = 25;
export function page(played, start) {
  return {
    start,
    total: played.length,
    rows: played.slice(start, start + pageSize).map(tuple),
  };
}
export function packView(view, known = 0) {
  if (!view.queue) return view;
  return {
    ...view,
    wire: 2,
    queue: view.queue.map(tuple),
    played: page(view.played, known <= view.played.length ? known : 0),
  };
}
export function patchView(base, change) {
  if (
    !base ||
    change.rev !== base.rev + 1 ||
    base.me !== change.me ||
    base.expires !== change.expires
  )
    return null;
  const { rev, now, poll } = change;
  if (
    change.delta === "cue" &&
    change.cue?.rev === base.cue.rev + 1 &&
    Number.isSafeInteger(change.cue.position) &&
    typeof change.cue.playing === "boolean" &&
    Number.isSafeInteger(change.cue.time)
  )
    return { ...base, rev, now, poll, cue: change.cue };
  if (
    change.delta !== "vote" ||
    typeof change.voted !== "boolean" ||
    !Number.isInteger(change.votes) ||
    change.votes < 0 ||
    change.votes > 8 ||
    !base.queue.some((t) => t.id === change.item)
  )
    return null;
  const queue = base.queue.map((t) =>
    t.id === change.item
      ? { ...t, votes: change.votes, voted: change.voted }
      : t,
  );
  if (base.order === "Votes")
    queue.sort(
      (a, b) =>
        Number(a.pending) - Number(b.pending) ||
        (a.pending ? 0 : b.votes - a.votes || a.id - b.id),
    );
  return { ...base, rev, now, poll, queue };
}
export async function unpackView(data, readPage, base) {
  if (data.wire !== 2) return data;
  let part = data.played;
  // Selected history is append-only. Never reuse it across seats or room lifetimes.
  const played =
    part.start &&
    base?.me === data.me &&
    base?.expires === data.expires &&
    base.rev < data.rev
      ? base.played.slice()
      : [];
  const count = part.total;
  if (!Number.isInteger(count) || count < 0 || count > 200)
    throw Error("Invalid history size");
  while (true) {
    if (
      part.total !== count ||
      part.start !== played.length ||
      part.rows.length !== Math.min(count - played.length, pageSize)
    )
      throw Error("Invalid history page");
    played.push(...part.rows.map(unpack));
    if (played.length === count) break;
    part = await readPage(data.rev, played.length);
    if (part.rev !== data.rev) throw Error("Room changed during pagination");
  }
  return { ...data, queue: data.queue.map(unpack), played };
}
