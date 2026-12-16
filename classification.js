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
  Happy: "happy|khush|खुशी|आनंद",
  Heartbreak: "heartbreak|broken heart|dil toota",
  Emotional: "emotional|भावुक",
  Melancholic: "melancholic|melancholy",
  Calm: "calm|sukoon|सुकून|शांत",
  Energetic: "energetic|high energy",
  Motivational: "motivation|motivational|प्रेरणा",
  Dreamy: "dreamy",
  Peaceful: "peaceful|शांति",
  Hopeful: "hopeful",
  Confident: "confident|confidence",
  Euphoric: "euphoric|euphoria",
  Dark: "dark music|dark vibes",
  Running: "running|jogging|दौड़",
  Gaming: "gaming|gamer",
  Driving: "driving|drive music",
  Travelling: "travelling|traveling|travel|सफर|प्रवास",
  Party: "party|पार्टी",
  Dancing: "dancing|dance|नृत्य",
  Meditation: "meditation|ध्यान",
  Sleeping: "sleep|sleeping|नींद|झोप",
  Relaxing: "relax|relaxing",
  Working: "working|work music",
  Morning: "morning|सुबह|सकाळ",
  "Rainy Day": "rainy day|monsoon|बारिश|पाऊस",
  Summer: "summer",
  Winter: "winter",
  Wedding: "wedding|shaadi|शादी|लग्न",
  Festival: "festival|उत्सव",
  Crush: "crush",
  Breakup: "breakup|break up",
  Friendship: "friendship|dosti|दोस्ती|मैत्री",
  "Exam Preparation": "exam preparation|exam prep",
  "Road Trip": "road trip",
  Sad: "sad|dukh|dukh bhare gaane|udaas|udas|dukhi|virah",
  Longing: "missing her|missing him|miss you|yaad|aathvan|athvan",
  Workout: "gym|workout|vyayam|beast mode",
  Coding: "coding|programming",
  Focus: "focus|coding|programming|lock in|ekagrata",
  Studying: "study|studying|exam|abhyas|padhai",
  Romantic: "romantic|pyaar|pyar|prem|love songs",
  Nostalgia:
    "nostalgia|nostalgic|old bollywood|nostalgia|purane gaane|juni gani",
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
  return { version: 2, labels, unknown: !labels.length };
}

const mood =
  "Sad Happy Romantic Heartbreak Emotional Melancholic Calm Energetic Motivational Dreamy Nostalgia Peaceful Hopeful Confident Euphoric Dark".split(
    " ",
  );
const activity =
  "Coding Studying Focus Workout Running Gaming Driving Travelling Party Dancing Meditation Sleeping Relaxing Working".split(
    " ",
  );
export const taxonomy = categories.map((name) => ({
  name,
  id:
    name === "Nostalgia"
      ? "nostalgic"
      : name.toLowerCase().replaceAll(" ", "-"),
  dimension: mood.includes(name)
    ? "mood"
    : activity.includes(name)
      ? "activity"
      : "context",
  version: 2,
}));
