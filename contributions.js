import { classify } from "./classification.js";
export const consentText =
  "Contribute song IDs and mood, activity or context labels inferred locally from playlist names. No titles, notes, history or taste profiles are sent. Separate from sharing. Uploads are currently disabled. Uncheck to withdraw.";
export function associations(playlist, prefs) {
  if (prefs.contribute !== true || prefs.private) return [];
  const { version, labels } = classify(playlist.title);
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
      version,
    })),
  );
}
