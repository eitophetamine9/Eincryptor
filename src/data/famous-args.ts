import type { FamousArgEntry } from "@/types/board";

export const FAMOUS_ARGS: readonly FamousArgEntry[] = [
  {
    id: "notpron",
    title: "Notpron",
    year: "2004-present",
    status: "playable",
    difficulty: "Cryptographer",
    summary:
      "The iconic browser-based riddle labyrinth spanning over 140 levels of HTML source clues, URL manipulation, image editing, and layered ciphers.",
    mechanics: [
      "HTML source inspection",
      "URL path manipulation",
      "Classical & binary ciphers",
      "Audio & image forensics",
    ],
    officialUrl: "https://notpron.org/",
    sourceLabel: "notpron.org",
    practiceTab: "osint-lab",
    practiceLabel: "Practice in OSINT Lab",
    starterClue:
      "Inspect the page source and URL bar before clicking anything—early doors often hide credentials in HTML comments.",
  },
  {
    id: "cicada-3301",
    title: "Cicada 3301",
    year: "2012-2014",
    status: "archived",
    difficulty: "Rabbit Hole",
    summary:
      "A legendary multi-year cryptographic recruitment puzzle blending OutGuess JPEG steganography, prime number math, PGP signatures, and the Liber Primus runic book.",
    mechanics: [
      "OutGuess steganography",
      "Gematria Primus runes",
      "PGP signature verification",
      "Prime & modular arithmetic",
    ],
    officialUrl: "https://uncovering-cicada.fandom.com/wiki/Cicada_3301_Wiki",
    sourceLabel: "Uncovering Cicada Wiki",
    practiceTab: "cipher-lab",
    practiceLabel: "Practice in Cipher Lab",
    starterClue:
      "Verify PGP signatures first, then test trailing file bytes and Caesar/Atbash shifts before diving into runic gematria.",
  },
  {
    id: "game-detectives-academy",
    title: "Game Detectives Academy",
    year: "2016-present",
    status: "playable",
    difficulty: "Novice",
    summary:
      "A hands-on training curriculum built by veteran ARG investigators with guided exercises covering ciphers, spectrograms, hex editors, and web sleuthing.",
    mechanics: [
      "Guided cipher drills",
      "Steganography fundamentals",
      "Audio spectrogram decoding",
      "Collaborative ARG methodology",
    ],
    officialUrl: "https://gamedetectives.net/academy/",
    sourceLabel: "gamedetectives.net",
    practiceTab: "cipher-lab",
    practiceLabel: "Practice in Cipher Lab",
    starterClue:
      "Work through Base64, Vigenere, and PNG chunk extraction modules in order to build an investigation checklist.",
  },
  {
    id: "mit-mystery-hunt",
    title: "MIT Mystery Hunt Archive",
    year: "1981-present",
    status: "playable",
    difficulty: "Cryptographer",
    summary:
      "The premier collegiate puzzlehunt archive featuring thousands of constraint grids, logic deductions, wordplay ladders, and interlocking metapuzzles.",
    mechanics: [
      "Constraint & logic grids",
      "Indexing & extraction",
      "Interlocking metapuzzles",
      "Cross-domain wordplay",
    ],
    officialUrl: "https://puzzles.mit.edu/",
    sourceLabel: "puzzles.mit.edu",
    practiceTab: "logic-lab",
    practiceLabel: "Practice in Logic Lab",
    starterClue:
      "When a puzzle gives no explicit instructions, look for paired data columns, grid dimensions, or canonical ordering to extract an answer.",
  },
  {
    id: "local-58",
    title: "Local 58",
    year: "2015-present",
    status: "playable",
    difficulty: "Adept",
    summary:
      "Kris Straub's pioneering analog horror broadcast series hiding split-second frame flashes, emergency alert anomalies, and archival web transmissions.",
    mechanics: [
      "Frame-by-frame analysis",
      "Analog broadcast distortion",
      "Audio spectrogram hidden cues",
      "Archival web trailheads",
    ],
    officialUrl: "https://www.youtube.com/@LOCAL58TV",
    sourceLabel: "YouTube @LOCAL58TV",
    practiceTab: "signal-lab",
    practiceLabel: "Practice in Signal Lab",
    starterClue:
      "Step through emergency broadcast slides one frame at a time and check closed captions alongside audio tones.",
  },
  {
    id: "marble-hornets",
    title: "Marble Hornets",
    year: "2009-2014",
    status: "archived",
    difficulty: "Adept",
    summary:
      "A landmark found-footage YouTube ARG pairing numbered video Entries with cryptic reply-channel codes, reversed audio distortion, and timeline reconstruction.",
    mechanics: [
      "Video anomaly hunting",
      "Audio reversal & distortion",
      "Cross-channel entry trails",
      "Chronological timeline assembly",
    ],
    officialUrl: "https://www.youtube.com/@MarbleHornets",
    sourceLabel: "YouTube @MarbleHornets",
    practiceTab: "signal-lab",
    practiceLabel: "Practice in Signal Lab",
    starterClue:
      "Track timestamps and cross-reference totheark response uploads—brief static bursts often hide single frames or reversed speech.",
  },
  {
    id: "welcome-home",
    title: "Welcome Home",
    year: "2023-present",
    status: "playable",
    difficulty: "Novice",
    summary:
      "An interactive restoration archive of a lost 1970s puppet television show concealing hidden hyperlinks, image alt-text messages, and secret guestbook entries.",
    mechanics: [
      "Hidden web pages & links",
      "Image alt-text & filenames",
      "Guestbook metadata clues",
      "Embedded audio clips",
    ],
    officialUrl: "https://www.clownillustration.com/welcome-home",
    sourceLabel: "clownillustration.com",
    practiceTab: "osint-lab",
    practiceLabel: "Practice in OSINT Lab",
    starterClue:
      "Hover over illustrations for off-script alt text, check image filenames, and look for subtle clickable glyphs tucked into page margins.",
  },
  {
    id: "i-love-bees",
    title: "I Love Bees",
    year: "2004",
    status: "archived",
    difficulty: "Cryptographer",
    summary:
      "42 Entertainment's Halo 2 promotional ARG where a corrupted beekeeping website led players to real-world payphones, GPS coordinates, and episodic audio dramas.",
    mechanics: [
      "GPS coordinate drops",
      "Payphone live audio cues",
      "Corrupted HTML text puzzles",
      "Cooperative community decoding",
    ],
    officialUrl: "https://en.wikipedia.org/wiki/I_Love_Bees",
    sourceLabel: "Wikipedia Archive",
    practiceTab: "signal-lab",
    practiceLabel: "Practice in Signal Lab",
    starterClue:
      "Study how fragmented countdown timers and GPS coordinate pairs synchronized thousands of players across time zones.",
  },
  {
    id: "kryptos",
    title: "Kryptos (CIA Sculpture)",
    year: "1990-present",
    status: "playable",
    difficulty: "Rabbit Hole",
    summary:
      "Jim Sanborn's copper cipher sculpture at CIA headquarters featuring four encrypted passages—three solved via Vigenere and transposition, and K4 still unbroken.",
    mechanics: [
      "Keyed Vigenere tableau",
      "Columnar transposition",
      "Known-plaintext cribs",
      "Unsolved K4 cryptanalysis",
    ],
    officialUrl: "https://en.wikipedia.org/wiki/Kryptos",
    sourceLabel: "Wikipedia Dossier",
    practiceTab: "cipher-lab",
    practiceLabel: "Practice in Cipher Lab",
    starterClue:
      "Reproduce K1 and K2 with the keyed KRYPTOS alphabet before testing Sanborn's published cribs BERLIN, CLOCK, EAST, and NORTHEAST on K4.",
  },
  {
    id: "r-arg-trailheads",
    title: "r/ARG Community Trailheads",
    year: "Active Daily",
    status: "community",
    difficulty: "Novice",
    summary:
      "An active public hub where indie creators drop new trailheads and investigators collaborate live on cipher breaks, web forensics, and narrative theories.",
    mechanics: [
      "Live creator trailheads",
      "Community solve threads",
      "Multi-platform web hunts",
      "Peer-reviewed puzzle tools",
    ],
    officialUrl: "https://www.reddit.com/r/ARG/",
    sourceLabel: "reddit.com/r/ARG",
    practiceTab: "osint-lab",
    practiceLabel: "Practice in OSINT Lab",
    starterClue:
      "Filter by active trailhead threads, verify external links before clicking, and bring unfamiliar cipher strings back to Eincryptor's labs.",
  },
];
