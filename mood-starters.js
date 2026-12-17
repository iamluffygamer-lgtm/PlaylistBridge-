// Independently selected title and credit references. Tags are editorial
// programming choices. No artwork, lyrics, samples or provider dumps.
import { track, key } from "./music.js";
import { categories } from "./classification.js";
export const starterVersion = 1;
const selections = [
  [
    "en",
    "vocals",
    [
      ["Here Comes the Sun", "The Beatles", "Happy|Morning|Peaceful|Hopeful"],
      ["Lovely Day", "Bill Withers", "Happy|Morning|Relaxing"],
      ["September", "Earth, Wind & Fire", "Happy|Party|Dancing|Nostalgia"],
      ["Dancing Queen", "ABBA", "Happy|Party|Dancing|Nostalgia"],
      [
        "Walking on Sunshine",
        "Katrina and the Waves",
        "Happy|Energetic|Morning",
      ],
      ["Happy", "Pharrell Williams", "Happy|Dancing|Party"],
      ["Good as Hell", "Lizzo", "Happy|Confident|Motivational"],
      ["Don't Stop Me Now", "Queen", "Happy|Workout|Energetic|Party|Driving"],
      [
        "I Wanna Dance with Somebody (Who Loves Me)",
        "Whitney Houston",
        "Happy|Party|Dancing",
      ],
      ["Mr. Blue Sky", "Electric Light Orchestra", "Happy|Driving|Road Trip"],
      [
        "Three Little Birds",
        "Bob Marley & The Wailers",
        "Happy|Relaxing|Hopeful",
      ],
      [
        "You Make My Dreams (Come True)",
        "Daryl Hall & John Oates",
        "Happy|Driving|Road Trip",
      ],
      [
        "Eye of the Tiger",
        "Survivor",
        "Workout|Motivational|Energetic|Running",
      ],
      ["Stronger", "Kanye West", "Workout|Confident|Energetic|Running"],
      [
        "Titanium",
        "David Guetta feat. Sia",
        "Workout|Party|Energetic|Confident",
      ],
      [
        "Can't Hold Us",
        "Macklemore & Ryan Lewis feat. Ray Dalton",
        "Workout|Running|Energetic|Party",
      ],
      ["Lose Yourself", "Eminem", "Workout|Motivational|Energetic"],
      ["Believer", "Imagine Dragons", "Workout|Energetic|Gaming"],
      ["The Final Countdown", "Europe", "Workout|Gaming|Energetic"],
      ["Pump It", "The Black Eyed Peas", "Workout|Party|Energetic|Running"],
      ["Levels", "Avicii", "Workout|Party|Energetic|Euphoric"],
      [
        "Dog Days Are Over",
        "Florence + The Machine",
        "Running|Driving|Energetic|Hopeful",
      ],
      ["Fast Car", "Tracy Chapman", "Driving|Road Trip|Emotional|Melancholic"],
      ["Dreams", "Fleetwood Mac", "Driving|Road Trip|Rainy Day|Nostalgia"],
      [
        "Somewhere Only We Know",
        "Keane",
        "Rainy Day|Nostalgia|Longing|Driving",
      ],
      ["Holocene", "Bon Iver", "Rainy Day|Calm|Late Night|Driving", "Indie"],
      [
        "The Night We Met",
        "Lord Huron",
        "Sad|Heartbreak|Longing|Late Night|Rainy Day",
        "Indie",
      ],
      [
        "Space Song",
        "Beach House",
        "Late Night|Dreamy|Rainy Day|Driving|Melancholic",
        "Indie",
      ],
      [
        "Sweater Weather",
        "The Neighbourhood",
        "Rainy Day|Driving|Late Night",
        "Indie",
      ],
      [
        "Sweet Disposition",
        "The Temper Trap",
        "Driving|Road Trip|Travelling|Dreamy",
        "Indie",
      ],
      ["Someone Like You", "Adele", "Sad|Heartbreak|Breakup|Longing"],
      ["Fix You", "Coldplay", "Sad|Emotional|Hopeful|Late Night"],
      ["Skinny Love", "Bon Iver", "Sad|Heartbreak|Rainy Day", "Indie"],
      ["All of Me", "John Legend", "Romantic|Wedding|Emotional"],
      ["Perfect", "Ed Sheeran", "Romantic|Wedding|Calm"],
      [
        "Can't Help Falling in Love",
        "Elvis Presley",
        "Romantic|Nostalgia|Wedding",
      ],
      ["Yellow", "Coldplay", "Romantic|Crush|Late Night"],
      ["Dreams Tonite", "Alvvays", "Romantic|Dreamy|Crush", "Indie"],
      ["Drive", "Incubus", "Driving|Road Trip|Travelling"],
      ["Life Is a Highway", "Tom Cochrane", "Driving|Road Trip|Travelling"],
      ["On the Road Again", "Willie Nelson", "Driving|Road Trip|Travelling"],
    ],
  ],
  [
    "hi",
    "vocals",
    [
      [
        "Agar Tum Saath Ho",
        "Alka Yagnik & Arijit Singh",
        "Sad|Heartbreak|Longing|Late Night",
      ],
      ["Channa Mereya", "Arijit Singh", "Sad|Longing|Heartbreak|Emotional"],
      ["Tum Hi Ho", "Arijit Singh", "Romantic|Longing|Late Night"],
      ["Kal Ho Naa Ho", "Sonu Nigam", "Sad|Emotional|Longing|Nostalgia"],
      [
        "Tujhe Bhula Diya",
        "Mohit Chauhan, Shekhar Ravjiani & Shruti Pathak",
        "Sad|Breakup|Longing|Late Night",
      ],
      ["Tadap Tadap", "KK & Dominique Cerejo", "Sad|Heartbreak|Longing"],
      ["Zara Sa", "KK", "Romantic|Crush|Late Night"],
      [
        "Pehla Nasha",
        "Udit Narayan & Sadhana Sargam",
        "Romantic|Crush|Dreamy|Nostalgia",
      ],
      ["Ek Ladki Ko Dekha", "Kumar Sanu", "Romantic|Crush|Nostalgia"],
      [
        "Kabira",
        "Rekha Bhardwaj & Tochi Raina",
        "Longing|Late Night|Travelling|Emotional",
      ],
      [
        "Iktara",
        "Kavita Seth & Amitabh Bhattacharya",
        "Calm|Rainy Day|Longing|Driving",
      ],
      [
        "Phir Se Ud Chala",
        "Mohit Chauhan",
        "Driving|Road Trip|Travelling|Dreamy",
      ],
      ["Ilahi", "Arijit Singh", "Driving|Road Trip|Travelling|Happy"],
      [
        "Yun Hi Chala Chal",
        "Udit Narayan, Hariharan & Kailash Kher",
        "Driving|Road Trip|Happy",
      ],
      ["Lakshya", "Shankar Mahadevan", "Motivational|Workout|Hopeful"],
      ["Zinda", "Siddharth Mahadevan", "Workout|Motivational|Energetic"],
      ["Aashayein", "KK & Salim Merchant", "Hopeful|Motivational"],
      [
        "Kahin Door Jab Din Dhal Jaye",
        "Mukesh",
        "Sad|Longing|Late Night|Nostalgia",
      ],
      ["Tu Jaane Na", "Atif Aslam", "Longing|Crush|Late Night|Romantic"],
      ["Sach Keh Raha Hai", "KK", "Sad|Longing|Heartbreak|Late Night"],
    ],
  ],
  [
    "mr",
    "vocals",
    [
      ["Yad Lagla", "Ajay Gogavale", "Romantic|Crush|Longing"],
      [
        "Sairat Zaala Ji",
        "Ajay Gogavale & Chinmayi Sripaada",
        "Romantic|Dreamy",
      ],
      ["Zingaat", "Ajay-Atul", "Energetic|Party|Dancing|Happy"],
      ["Man Udhan Varyache", "Shankar Mahadevan", "Calm|Rainy Day|Dreamy"],
      ["Kadhi Tu", "Hrishikesh Ranade", "Romantic|Longing|Late Night"],
    ],
  ],
  [
    "",
    "instrumental",
    [
      ["Clair de lune", "Claude Debussy", "Sleeping|Late Night"],
      ["Gymnopédie No. 1", "Erik Satie", "Sleeping|Rainy Day"],
      [
        "Prelude in C Major, BWV 846",
        "Johann Sebastian Bach",
        "Morning|Working",
      ],
      ["River Flows in You", "Yiruma", "Romantic|Rainy Day"],
      ["Nuvole Bianche", "Ludovico Einaudi", "Emotional|Rainy Day"],
      [
        "Comptine d’un autre été, l’après-midi",
        "Yann Tiersen",
        "Dreamy|Rainy Day",
      ],
      ["Avril 14th", "Aphex Twin", "Late Night|Working"],
      ["An Ending (Ascent)", "Brian Eno", "Meditation|Sleeping"],
      ["A Walk", "Tycho", "Driving|Working"],
      ["Your Hand in Mine", "Explosions in the Sky", "Dreamy|Working"],
      ["Kiss the Rain", "Yiruma", "Rainy Day|Sleeping"],
      ["Una Mattina", "Ludovico Einaudi", "Morning|Working"],
    ],
  ],
];
export function reviewedCollection(pack) {
  if (
    pack.version !== starterVersion ||
    pack.permission !== "original-editorial-references" ||
    !pack.source
  )
    throw Error("Review collection provenance");
  const seen = new Set();
  return pack.rows.map(({ song, tags, voice }) => {
    const t = track({ ...song, provenance: "editorial" });
    if (
      !t.artist ||
      seen.has(key(t)) ||
      !tags.length ||
      tags.some((c) => !categories.includes(c)) ||
      !["instrumental", "vocals", ""].includes(voice)
    )
      throw Error("Invalid starter");
    seen.add(key(t));
    return {
      t,
      tags,
      voice,
      source: pack.source,
      permission: pack.permission,
      version: pack.version,
      verification: "editorial reference · playback unverified",
    };
  });
}
export function starters() {
  return reviewedCollection({
    version: 1,
    source: "PlaylistBridge editorial",
    permission: "original-editorial-references",
    rows: selections.flatMap(([language, voice, rows]) =>
      rows.map(([title, artist, tags, genre = ""]) => ({
        song: {
          title,
          artist,
          language,
          genre: language === "hi" ? "Bollywood" : genre,
        },
        voice,
        tags: [
          ...tags.split("|"),
          ...(voice === "instrumental"
            ? ["Calm", "Peaceful", "Studying", "Coding", "Focus", "Relaxing"]
            : []),
        ],
      })),
    ),
  });
}
