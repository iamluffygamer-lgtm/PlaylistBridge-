// Transliterate supported dictionary phrases before matching. Unknown words remain intact.
const aliases = {
  भरे: "bhare",
  गाने: "gaane",
  गाणी: "gani",
  दुःख: "dukh",
  दुख: "dukh",
  उदास: "udaas",
  विरह: "virah",
  याद: "yaad",
  आठवण: "aathvan",
  प्यार: "pyaar",
  प्रेम: "prem",
  व्यायाम: "vyayam",
  जिम: "gym",
  अभ्यास: "abhyas",
  पढ़ाई: "padhai",
  पढाई: "padhai",
  कोडिंग: "coding",
  एकाग्रता: "focus",
  पुराने: "purane",
  जुनी: "juni",
  रात: "raat",
  रात्री: "ratri",
  नहीं: "nahi",
  नही: "nahi",
  नाही: "nahi",
  नको: "nako",
  मत: "mat",
};
const lexicon = {
  Sad: "sad|dukh|dukh bhare gaane|udaas|udas|dukhi|virah",
  Longing: "missing her|missing him|miss you|yaad|aathvan|athvan",
  Workout: "gym|workout|vyayam|beast mode",
  Coding: "coding|programming",
  Focus: "focus|coding|programming|lock in|ekagrata",
  Studying: "study|studying|exam|abhyas|padhai",
  Romantic: "romantic|pyaar|pyar|prem|love songs",
  Nostalgia: "old bollywood|nostalgia|purane gaane|juni gani",
  "Late Night": "3 am|3am|late night|raat ko|ratri|midnight",
};
export const categories = Object.keys(lexicon);
const tokens = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .match(/[\p{L}\p{M}\p{N}]+/gu) || [];
export function classify(title) {
  const words = tokens(title).map((w) =>
    Object.hasOwn(aliases, w) ? aliases[w] : w,
  );
  const labels = [];
  for (const [category, terms] of Object.entries(lexicon)) {
    let confidence = 0;
    for (const term of terms.split("|")) {
      const phrase = term.split(" ");
      words.forEach((_, i) => {
        if (!phrase.every((w, j) => words[i + j] === w)) return;
        if (
          words
            .slice(Math.max(0, i - 3), i)
            .some((w) =>
              [
                "no",
                "not",
                "never",
                "without",
                "non",
                "nahi",
                "nahin",
                "nako",
                "mat",
              ].includes(w),
            ) ||
          words
            .slice(i + phrase.length, i + phrase.length + 2)
            .some((w) => ["nahi", "nahin", "nako"].includes(w))
        )
          return;
        confidence = Math.max(confidence, phrase.length > 1 ? 0.95 : 0.8);
      });
    }
    if (confidence) labels.push({ category, confidence });
  }
  return { version: 1, labels, unknown: !labels.length };
}
