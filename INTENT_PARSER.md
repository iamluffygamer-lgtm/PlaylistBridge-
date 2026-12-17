# Local playlist interpretation

The phrase parser runs only when the listener selects Interpret or presses Enter in the description. A changed prompt must be interpreted before it can influence generation. No model, account, audio analysis or remote prompt service is involved.

The version 1 request contains tags, optional weights, ordered stages, count, language, voice, genre, minutes, seed artists and titles, excluded artists, songs, versions and categories, and a discovery intensity. The UI separately collects selected recordings and online permissions. Warnings require review before generation.

| Description | Expected interpretation |
| --- | --- |
| 30 Hindi songs for a sad midnight drive, excluding Arijit Singh | 30, Hindi, Sad, Late Night, Driving, excluded artist |
| Calm instrumental music for studying | Calm, Studying, required instrumental |
| raat ko yaad ke gaane | Late Night and Longing |
| १० हिंदी गाने जिम के लिए | 10, Hindi, Workout |
| अभ्यासासाठी शांत गाणी | Studying and Calm |
| not sad but happy | Happy with Sad excluded |
| calm then hopeful then motivational | Three thematic stages |

NFKC, lowercase conversion and Devanagari numeral conversion precede count extraction. Existing classification handles dictionary transliterations and category aliases. Studio adds phrases for driving, rain, longing, crushes, transitions and emphasis. Reflection maps to Calm and hope to Hopeful. Stage separators include then, arrows, फिर and नंतर. A stage with multiple matches takes its first recognized category. The listener can replace it.

Use “like Adele” for an artist or quote a song title without an artist cue. A title can identify several recordings. Selecting a local song gives stronger evidence. Bare exclusions default to artist names. Prefix song exclusions with song or track. Exclusion terms are editable comma-separated lists. Unknown phrases, conflicting language or voice signals and uncertain negative clauses need review. A negative language phrase requires correction to a supported positive language or an explicitly broadened request.

The parser supports selected English, Hindi, Hinglish and Marathi patterns. It cannot reliably resolve arbitrary names, aliases, complex negatives, mixed clauses or unsupported languages. Unrecognized words in a partly recognized request can be missed. Check the interpreted controls. No category describes a listener's psychological state.
