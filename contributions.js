import { classify } from "./classification.js";
export const consentText =
  "Allow automatic updates for playlists I explicitly enroll. Send original song credits and inferred categories on edits. Private names and history stay local. Disable to stop future sends. Use Contributions to withdraw past observations.";
export function associations(playlist, prefs) {
  if (prefs.contribute !== true || prefs.private) return [];
  const { labels } = classify(playlist.title);
  return [
    ...new Set(
      playlist.tracks
        .map((t) => t.apple)
        .filter((x) => typeof x === "string" && /^\d{1,20}$/.test(x)),
    ),
  ].flatMap((apple) =>
    labels.map(({ category, confidence }) => ({
      apple,
      category,
      confidence,
      version: 1,
    })),
  );
}
