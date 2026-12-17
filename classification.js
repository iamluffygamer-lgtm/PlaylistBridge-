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

// Studio-only interpretation. Keep the shared contribution taxonomy unchanged.
export const studioLanguages = {
  en: /\benglish\b|इंग्रजी|अंग्रेज़ी|अंग्रेजी/u,
  hi: /\bhindi\b|हिन्दी|हिंदी/u,
  mr: /\bmarathi\b|मराठी/u,
};
export function interpret(description) {
  const text = description
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[०-९]/gu, (c) => String(c.charCodeAt(0) - 2406));
  const warnings = [],
    artists = [],
    songs = [],
    avoid = [],
    versions = [],
    negative = [];
  const numbers = [
    ...text.matchAll(
      /(?:^|\s)(\d+)\s*(?:songs?|tracks?|गाणी|गाने|gaane|gani|gane|hindi|marathi|english|हिंदी|मराठी|$)/gu,
    ),
  ].map((m) => Number(m[1]));
  if (
    !numbers.length &&
    /^\s*\d+\s+(?!am\b|pm\b|minutes?\b|hours?\b|bpm\b)/u.test(text)
  )
    numbers.push(parseInt(text, 10));
  if (new Set(numbers).size > 1 || numbers.some((n) => n < 1 || n > 100))
    warnings.push("Choose one length from 1 to 100.");

  const version =
    /^(live|remix|acoustic|cover|instrumental|karaoke|slowed|remaster)(?:ed|es|s| versions?| recordings?| songs?)?$/u;
  const clauses = text
    .replace(
      /\b(?:sad|happy|calm|romantic)\s+(?:nahi|nako)\b/gu,
      (s) => "not " + s.split(" ")[0] + ";",
    )
    .replace(/\bbut\b|लेकिन|पण/gu, ";");
  const without = clauses.replace(
    /(?:\b(?:excluding|exclude|except|avoid|without|no|not|skip|don't want|do not include)\b|छोड़कर|वगळून)\s+([^.;\n]+)/gu,
    (_, value) => {
      for (const part of value.split(/,|\band\b|&/u)) {
        const term = part
          .trim()
          .replace(/[.!?]+$/, "")
          .replace(
            /^(sad|happy|romantic|calm|energetic) (songs?|music)$/,
            "$1",
          );
        if (!term) continue;
        if (version.test(term)) versions.push(term.match(version)[1]);
        else if (/^(?:song |track |["“])/.test(term))
          songs.push(
            term.replace(/^(?:song |track )/, "").replace(/["“”]/g, ""),
          );
        else if (categories.some((c) => c.toLowerCase() === term))
          negative.push(categories.find((c) => c.toLowerCase() === term));
        else if (term === "vocals") versions.push("vocals");
        else avoid.push(term.replace(/^artist /, ""));
      }
      return "";
    },
  );
  if (
    /\b(?:no|not|except|excluding|without|exclude|avoid|skip|never|nahi|nako|mat|chhodkar)\b|नहीं|नको|नाही|वगळ|छोड़|बिना|मत/u.test(
      text,
    ) &&
    !/(?:\b(?:excluding|exclude|except|avoid|without|no|not|skip)\b)\s+[^.;\n]+/u.test(
      text,
    )
  )
    warnings.push(
      "Check the negative phrase. Enter exclusions explicitly before generating.",
    );
  if (avoid.length || songs.length || negative.length || versions.length)
    warnings.push(
      "Review exclusions. Move any misread artist, song or version to the right field.",
    );
  const lang = Object.entries(studioLanguages)
    .filter(([, pattern]) => pattern.test(without))
    .map(([code]) => code);
  if (lang.length > 1)
    warnings.push("Choose one required language or explicitly allow any.");
  if (
    avoid.some((s) =>
      Object.values(studioLanguages).some((pattern) => pattern.test(s)),
    )
  )
    warnings.push(
      "Language exclusions need an explicit required language. Remove the misread artist and select a language.",
    );
  if (
    /\b(?:spanish|punjabi|french|korean|tamil|telugu|bengali|german|japanese|gujarati|urdu|malayalam|kannada)\b/u.test(
      text,
    )
  )
    warnings.push(
      "This language is unsupported. Choose an available language or explicitly accept any.",
    );
  const stripped = without.replace(
    /\b(?:like|similar to|by|artist)\s+["“]([^"”]+)["”]/gu,
    (_, v) => {
      artists.push(v);
      return "";
    },
  );
  const freeArtist =
    /\b(?:similar to|like|by|artist)\s+([\p{L}\p{M} .'-]{2,70})(?:$|[;,])/u
      .exec(stripped)?.[1]
      ?.trim();
  if (
    freeArtist &&
    !/\b(?:my|me|someone|favourite|favorite)\b/u.test(freeArtist)
  ) {
    artists.push(freeArtist);
    warnings.push("Check the artist reference before generating.");
  }
  const songRefs = [...stripped.matchAll(/["“]([^"”]+)["”]/gu)].map(
    (m) => m[1],
  );
  if (
    /\b(?:like|similar to|by|artist)\s+/u.test(stripped) &&
    !artists.length &&
    !songRefs.length
  )
    warnings.push("Enter the artist or choose a seed song below.");
  const extended = stripped
    .replace(/\b(?:start with|begin with)\b/gu, "")
    .replace(/missing someone|miss someone|आठवणी|यादों/gu, "longing yaad")
    .replace(/secretly in love|secret crush|एकतर्फी प्रेम/gu, "crush romantic")
    .replace(/\brainy\b|\bbaarish\b|\bpaus\b|पावसाळा/gu, "rainy day")
    .replace(/\bdrive\b|ड्राइव|ड्राईव्ह/gu, "driving")
    .replace(/\benergy\b|जोश|उत्साही/gu, "energetic")
    .replace(/\bhope\b|आशा/gu, "hopeful")
    .replace(/\breflection\b/gu, "calm")
    .replace(/\bshant\b|\bshaant\b|शांतता/gu, "calm")
    .replace(/\braat\b|आधी रात|रात्रीच्या/gu, "midnight")
    .replace(/अभ्यासासाठी|पढ़ाई के लिए/gu, "studying");
  const segments = extended.split(
    /→|->|\b(?:then|gradually(?: become)?|followed by|फिर)\b|फिर|नंतर|मग|\bto\b(?=\s+(?:happy|sad|calm|energetic|motivation|hope))/u,
  );
  const groups = segments.map((s) => classify(s).labels.map((x) => x.category));
  const tags = [...new Set(groups.flat())].filter((t) => !negative.includes(t));
  const stages = groups.filter((g) => g.length).map((g) => g[0]);
  if (stages.length > 4) warnings.push("Choose at most four stages.");
  const voice =
    /instrumental|वाद्य|बिना बोल/u.test(without) || versions.includes("vocals")
      ? "instrumental"
      : /vocals?|singing/u.test(without) || versions.includes("instrumental")
        ? "vocals"
        : "";
  if (
    (voice && versions.includes(voice)) ||
    (/instrumental/u.test(without) && /vocals?/u.test(without))
  )
    warnings.push("Conflicting vocal preferences. Choose one.");
  const genre =
    /(?:\bacoustic\b|\bindie\b|\bbollywood\b|\bjazz\b|\brock\b|\bpop\b)/u.exec(
      without,
    )?.[0] || "";
  if (!tags.length && !artists.length && !songRefs.length && !genre && !voice)
    warnings.push(
      "No clear musical direction. Select a mood, activity or seed.",
    );
  if (
    /\b(?:bpm|tempo|key of|acoustic|explicit|clean only|only|must|strictly)\b/u.test(
      without,
    )
  )
    warnings.push(
      "Check strict requirements. Tempo, acoustic measurements and content ratings are unavailable.",
    );
  const minutes = Number(text.match(/(\d+)\s*(?:minutes?|mins?)\b/u)?.[1] || 0);
  const emphasis = tags.find(
    (t) =>
      extended.includes("mostly " + t.toLowerCase()) ||
      extended.includes("more " + t.toLowerCase()),
  );
  return {
    version: 1,
    minutes,
    tags,
    stages: stages.length > 1 ? stages.slice(0, 4) : [],
    weights: emphasis ? { [emphasis]: 2 } : {},
    count: numbers[0] || 20,
    language: lang.length === 1 ? lang[0] : "",
    voice,
    genre,
    artists,
    songRefs,
    avoid,
    songs,
    versions: versions.filter((v) => !["vocals", "instrumental"].includes(v)),
    negative,
    intensity: /favourites|favorites|familiar/.test(text)
      ? 1
      : /explore|different|new music/.test(text)
        ? 4
        : 2,
    warnings,
  };
}
