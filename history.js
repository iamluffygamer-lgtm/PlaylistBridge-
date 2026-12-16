export function historyTitle(entry, lists) {
  return (
    lists.find((p) => p.id === entry.playlistId)?.title || entry.playlist || ""
  );
}
export function recentPlaylists(rows, lists) {
  const byId = new Map(lists.map((p) => [p.id, p]));
  return [...new Set(rows.map((h) => h.playlistId))]
    .map((id) => byId.get(id))
    .filter(Boolean)
    .slice(0, 6);
}
