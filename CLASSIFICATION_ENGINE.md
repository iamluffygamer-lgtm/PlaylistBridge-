# Local playlist classification

classification.js exposes classify(title). Version 1 uses Unicode NFKC, lowercase word tokens, dictionary transliteration for supported Hindi and Marathi words, and English and Romanized phrase matching. It reads the supplied name locally. No profile, listening history or sensitive traits are inputs or outputs.

Results contain version, labels and unknown. A label contains category and confidence. Single terms score 0.8 and phrases score 0.95. The strongest match per category wins. No matches yields an empty list and unknown true. Negation checks up to three preceding tokens and two following tokens for supported postpositions. This deliberately conservative heuristic can miss sarcasm, unusual spelling or independent clauses.

Coding Music yields Coding and Focus. Exam Lock In yields Studying and Focus. Dukh Bhare Gaane yields Sad. Not Sad Anymore suppresses Sad. Other categories include Romantic, Longing, Workout, Nostalgia and Late Night. See tests/music.mjs for fixtures. Version changes must be coordinated with the server allowlist before aggregation.
