import type { AppTab } from "@/types/navigation";

export type WalkthroughCipherFocus = "caesar" | "runic" | "hex";
export type WalkthroughSignalFocus = "morse" | "spectrogram" | "sstv" | "dtmf";
export type WalkthroughVisualFocus = "braille" | "fingerspelling";
export type WalkthroughLogicFocus =
  | "nonogram"
  | "sudoku"
  | "tiles"
  | "state-machine";
export type WalkthroughOsintFocus = "metadata" | "visual-diff" | "desktop";
export type WalkthroughArgHubFocus = "famous" | "board";

export interface WalkthroughExample {
  readonly label: string;
  readonly sample: string;
}

export interface WalkthroughTryChallenge {
  readonly prompt: string;
  readonly sampleInput: string;
  readonly copyable?: boolean;
  readonly inputLabel: string;
  readonly placeholder: string;
  readonly acceptedAnswers: readonly string[];
  readonly hint: string;
  readonly successNote: string;
}

export interface WalkthroughStep {
  readonly id: string;
  readonly areaLabel: string;
  readonly tab: AppTab;
  readonly cipherFocus?: WalkthroughCipherFocus;
  readonly signalFocus?: WalkthroughSignalFocus;
  readonly visualFocus?: WalkthroughVisualFocus;
  readonly logicFocus?: WalkthroughLogicFocus;
  readonly osintFocus?: WalkthroughOsintFocus;
  readonly argHubFocus?: WalkthroughArgHubFocus;
  readonly badge: string;
  readonly title: string;
  readonly summary: string;
  readonly tips: readonly string[];
  readonly examples: readonly WalkthroughExample[];
  readonly tryChallenge: WalkthroughTryChallenge;
}

function normalizeAnswerText(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

function compactAnswerText(normalized: string): string {
  return normalized.replace(/\s+/g, "");
}

export function verifyWalkthroughTryAnswer(
  step: WalkthroughStep,
  rawInput: string
): boolean {
  const normalizedInput = normalizeAnswerText(rawInput);
  if (normalizedInput.length === 0) {
    return false;
  }
  const compactInput = compactAnswerText(normalizedInput);

  for (const candidate of step.tryChallenge.acceptedAnswers) {
    const normalizedCandidate = normalizeAnswerText(candidate);
    if (normalizedCandidate.length === 0) {
      continue;
    }
    if (
      normalizedInput === normalizedCandidate ||
      compactInput === compactAnswerText(normalizedCandidate)
    ) {
      return true;
    }
  }

  return false;
}

export const WALKTHROUGH_STEPS: readonly WalkthroughStep[] = [
  {
    id: "workspace",
    areaLabel: "Home",
    tab: "overview",
    badge: "01 / Workspace",
    title: "Welcome to Eincryptor",
    summary:
      "Every cipher, signal analyzer, logic verifier, and file inspector runs locally in Rust/WASM and client-side DSP. Use the navigation bar to switch labs, toggle Detective Noir BGM, or replay this tour anytime.",
    tips: [
      "Green WASM READY or PASS status confirms offline cryptographic & forensic verification is active.",
      "Click the BGM pill or slider icon in the header for detective ambience.",
    ],
    examples: [
      { label: "Offline Core", sample: "11 Ciphers + Signals + Logic + OSINT" },
      { label: "AI Grader", sample: "WASM Proof -> Llama 3.3 Fairness" },
    ],
    tryChallenge: {
      prompt:
        "Check the 01 / WASM Engine card status pill (or the top WASM badge) to verify the local engine is active.",
      sampleInput: "Hero badge / card status: PASS or VERIFIED",
      inputLabel: "Engine status badge",
      placeholder: "Status label from card or header",
      acceptedAnswers: ["WASM READY", "WASM", "VERIFIED", "PASS"],
      hint: "Look at the emerald pill on the 01 / WASM Engine card (PASS) or the header status indicator (WASM READY).",
      successNote:
        "Verified — your browser's offline Rust/WASM forensic core is online.",
    },
  },
  {
    id: "substitution",
    areaLabel: "Caesar",
    tab: "cipher-lab",
    cipherFocus: "caesar",
    badge: "02 / Substitution Ciphers",
    title: "Caesar, Vigenère, Atbash & ROT47",
    summary:
      "Substitution ciphers shift or mirror characters. Pick Decode, paste your ciphertext, and adjust the shift or keyword.",
    tips: [
      "Caesar: drag ROT-01 to ROT-25 or tap All 25 Shifts to spot plaintext instantly.",
      "Vigenère: enter an A-Z keyword (e.g. LEMON) to decode polyalphabetic text.",
      "Atbash & ROT47 are symmetric: encoding and decoding apply the same flip.",
    ],
    examples: [
      { label: "Caesar +3", sample: "KHOOR ZRUOG -> HELLO WORLD" },
      { label: "Vigenère", sample: "Lxfopv ef Rnhr! (LEMON) -> Attack at Dawn!" },
    ],
    tryChallenge: {
      prompt:
        "Switch Cipher Lab to Decode, paste the Caesar ciphertext below, and shift back by 3.",
      sampleInput: "KHOOR ZRUOG",
      copyable: true,
      inputLabel: "Decoded plaintext",
      placeholder: "Two-word decoded plaintext",
      acceptedAnswers: ["HELLO WORLD", "HELLO"],
      hint: "Select Caesar in Decode mode and move the shift slider to ROT-03 (or tap All 25 Shifts).",
      successNote:
        "Decoded — Caesar ROT-03 turns KHOOR ZRUOG straight into HELLO WORLD.",
    },
  },
  {
    id: "runic-railfence",
    areaLabel: "Runes",
    tab: "cipher-lab",
    cipherFocus: "runic",
    badge: "03 / Runes & Transposition",
    title: "Elder Futhark Runic & Rail Fence",
    summary:
      "Decode carved Elder Futhark inscriptions or scramble letter order across zig-zag rails.",
    tips: [
      "Runic: tap the 24-rune keypad below the output box; TH maps to ᚦ and NG maps to ᛜ.",
      "Rail Fence: slide Rail Count (2 to 10) to untangle zig-zag transpositions.",
    ],
    examples: [
      { label: "Runic", sample: "ᚦᛁᛜ ᚱᚢᚾᛖ -> THING RUNE" },
      { label: "Rail Fence (3)", sample: "WECRLTEERDSOEEFEAOCAIVDEN" },
    ],
    tryChallenge: {
      prompt:
        "Paste this Elder Futhark inscription into Runic Decode (or enter it via the rune keypad).",
      sampleInput: "ᚦᛁᛜ ᚱᚢᚾᛖ",
      copyable: true,
      inputLabel: "Decoded rune phrase",
      placeholder: "Two-word decoded rune phrase",
      acceptedAnswers: ["THING RUNE", "THING"],
      hint: "ᚦ decodes to TH and ᛜ decodes to NG, revealing a two-word phrase ending with RUNE.",
      successNote:
        "Decoded — Elder Futhark maps ᚦᛁᛜ ᚱᚢᚾᛖ cleanly to THING RUNE.",
    },
  },
  {
    id: "encodings",
    areaLabel: "Hex/Bin",
    tab: "cipher-lab",
    cipherFocus: "hex",
    badge: "04 / Numeric & Encodings",
    title: "Base64, A1Z26, Hex & 8-Bit Binary",
    summary:
      "Layered ARG puzzles often wrap ciphertext in Base64, numbers, hex, or binary. Use Swap to chain multiple decoding steps in seconds.",
    tips: [
      "Base64 ends with = or ==; Hex uses 0-9 and A-F pairs; Binary uses 8-bit octets.",
      "Click Swap after decoding layer one to feed the result straight into the next cipher.",
    ],
    examples: [
      { label: "Hex", sample: "4F 42 53 49 44 49 41 4E -> OBSIDIAN" },
      { label: "Binary", sample: "01000001 01010010 01000111 -> ARG" },
    ],
    tryChallenge: {
      prompt:
        "Decode these three 8-bit binary octets in Cipher Lab (or decode the Hex sample).",
      sampleInput: "01000001 01010010 01000111",
      copyable: true,
      inputLabel: "Decoded ASCII word",
      placeholder: "Decoded ASCII text",
      acceptedAnswers: ["ARG", "OBSIDIAN"],
      hint: "Pick Binary (8-bit) in Decode mode and paste the three octets to get a 3-letter acronym.",
      successNote:
        "Decoded — those three 8-bit ASCII bytes spell ARG.",
    },
  },
  {
    id: "morse-dtmf",
    areaLabel: "Morse",
    tab: "signal-lab",
    signalFocus: "morse",
    badge: "05 / CW & Phone Signals",
    title: "Morse Tapper & DTMF Keyer",
    summary:
      "Tap out dots and dashes with live 650 Hz Web Audio CW synthesis, or switch to DTMF Keyer to generate and decode classic phone dual-tone frequencies.",
    tips: [
      "Morse: hold <= 180 ms for a dot (.), > 180 ms for a dash (-), or tap Spacebar.",
      "DTMF: paste Hz pairs like 697:1209 770:1336 to decode touch-tone keys in WASM.",
    ],
    examples: [
      { label: "Morse SOS", sample: "... --- ..." },
      { label: "DTMF 1-5-9", sample: "697:1209 770:1336 852:1477" },
    ],
    tryChallenge: {
      prompt:
        "Tap or enter this classic 3-letter CW beacon in the Morse Tapper below.",
      sampleInput: "... --- ...",
      copyable: true,
      inputLabel: "Decoded Morse signal",
      placeholder: "Three-letter distress code",
      acceptedAnswers: ["SOS"],
      hint: "Three short dots decode to S, three long dashes to O, and three dots to S.",
      successNote:
        "Confirmed — ... --- ... decodes to the universal SOS beacon.",
    },
  },
  {
    id: "spectrogram-sstv",
    areaLabel: "Signals",
    tab: "signal-lab",
    signalFocus: "spectrogram",
    badge: "06 / Spectrograms, SSTV & Frames",
    title: "Audio Glyphs, Radio & Single-Frame Clues",
    summary:
      "Synthesize or inspect hidden spectrogram text inside audio waveforms, step frame-by-frame to catch single-frame flashes & subtitle cues, or tune SSTV radio transmissions.",
    tips: [
      "Synthesize any phrase into a downloadable .WAV and watch the letters emerge on the waterfall canvas.",
      "Scrub to Frame 14 in the 24-frame clue reel or check sub-250 ms subtitle anomalies.",
    ],
    examples: [
      { label: "Spectrogram", sample: "1.2–5.2 kHz additive text harmonics" },
      { label: "SSTV Radio", sample: "Martin M1 scanlines + Numbers Station" },
    ],
    tryChallenge: {
      prompt:
        "Scrub the 24-frame clue reel to Frame 14 (or check the VTT flash cue) to uncover the hidden key.",
      sampleInput: "Frame 14 anomaly / VTT flash cue",
      inputLabel: "Hidden anomaly key",
      placeholder: "Anomaly key (KEY:WORD-#)",
      acceptedAnswers: [
        "OBSIDIAN 7",
        "OBSIDIAN7",
        "OBSIDIAN-7",
        "KEY:OBSIDIAN-7",
      ],
      hint: "Step forward to Frame 14 in Spectrogram & Frames — the anomaly spike flashes KEY:OBSIDIAN-7.",
      successNote:
        "Spotted — Frame 14 embeds KEY:OBSIDIAN-7 inside a single-frame flash.",
    },
  },
  {
    id: "visual-codes",
    areaLabel: "Visual",
    tab: "visual-codes",
    visualFocus: "braille",
    badge: "07 / Visual Codes",
    title: "6-Dot Braille & ASL / FSL Signs",
    summary:
      "Toggle raised Braille dots 1–6 via Rust bitmask lookup, or switch to ASL/FSL Fingerspelling (including Filipino Ñ and NG) to spell any phrase visually.",
    tips: [
      "Braille: Dots 1-2-3 sit on the left column and Dots 4-5-6 on the right.",
      "Fingerspelling: toggle FSL to unlock Ñ and greedy NG digraph handshapes.",
    ],
    examples: [
      { label: "Braille H", sample: "⠓ (0b010011) -> H" },
      { label: "FSL", sample: "28 manual glyphs including Ñ and NG" },
    ],
    tryChallenge: {
      prompt:
        "Raise Braille dots 1, 2, and 5 (bitmask 0b010011) on the interactive pad to identify the letter.",
      sampleInput: "⠓ · Dots 1-2-5 (0b010011)",
      inputLabel: "Decoded Braille letter",
      placeholder: "Single A-Z letter",
      acceptedAnswers: ["H"],
      hint: "Click top-left (dot 1), middle-left (dot 2), and middle-right (dot 5) on the 6-dot cell.",
      successNote:
        "Matched — raised Braille dots 1-2-5 (0b010011) decode to H.",
    },
  },
  {
    id: "logic-lab",
    areaLabel: "Logic",
    tab: "logic-lab",
    logicFocus: "nonogram",
    badge: "08 / Logic & State Grids",
    title: "Nonograms, Sudoku, Tiles & State Machines",
    summary:
      "Solve deterministic ARG mini-games verified in Rust/WASM: paint 5×5 & 7×7 Nonograms, extract vault coordinates from Sudoku locks, slide cipher tiles, or trace relay state machines.",
    tips: [
      "Nonogram: tap to shade, tap again or right-click to mark X; satisfied clues turn emerald.",
      "Sudoku & State Machines output vault lock coordinates and gate tokens upon exact solve.",
    ],
    examples: [
      { label: "Nonogram", sample: "5×5 Keyhole Sigil -> LOCK-492" },
      { label: "State Gate", sample: "5-state DFA + Sequence Lock dials" },
    ],
    tryChallenge: {
      prompt:
        "Solve the 5×5 Keyhole Sigil Nonogram in Logic Lab to reveal its vault lock token.",
      sampleInput: "5×5 Keyhole Sigil Nonogram -> Vault Lock Token",
      inputLabel: "Unlocked vault code",
      placeholder: "Vault token (LOCK-###)",
      acceptedAnswers: [
        "LOCK-492",
        "LOCK492",
        "N 51° 30' / LOCK-492",
        "N 51 30 LOCK 492",
      ],
      hint: "Shade the keyhole pattern using the row clues [3], [2,2], [3], [1], [3] to unlock LOCK-492.",
      successNote:
        "Unlocked — the solved 5×5 Keyhole Sigil yields vault token LOCK-492.",
    },
  },
  {
    id: "osint-lab",
    areaLabel: "OSINT",
    tab: "osint-lab",
    osintFocus: "metadata",
    badge: "09 / Digital & Web Sleuthing",
    title: "Metadata, Contrast Diff & Virtual Desktop",
    summary:
      "Inspect PNG/JPEG/HTML files for hidden chunks, trailing bytes, comments, and zero-width text; reveal dark-on-dark clues via contrast/LSB diff; and hunt logs in a virtual desktop shell.",
    tips: [
      "Load Sample Evidence PNG to uncover hidden tEXt chunks and trailing bytes after IEND.",
      "Boost contrast or switch to Diff Heatmap in Visual Forensics, or run ls -a & grep in Virtual Desktop.",
    ],
    examples: [
      { label: "File Forensics", sample: "PNG chunks + EXIF + Zero-Width Stego" },
      { label: "Desktop Shell", sample: "ls -a /briefcase · grep · strings" },
    ],
    tryChallenge: {
      prompt:
        "Click Load Sample Evidence PNG in Metadata & Trails and inspect the trailing bytes after IEND.",
      sampleInput: "Sample Evidence PNG -> Trailing bytes after IEND",
      inputLabel: "Recovered trailing key",
      placeholder: "Trailing ASCII key",
      acceptedAnswers: [
        "OBSIDIAN-KEY-77",
        "OBSIDIANKEY77",
        "EOC:OBSIDIAN-KEY-77",
      ],
      hint: "Load the sample PNG in Metadata & Trails and check the Trailing Bytes panel for EOC:OBSIDIAN-KEY-77.",
      successNote:
        "Recovered — the hidden bytes appended past PNG IEND carry OBSIDIAN-KEY-77.",
    },
  },
  {
    id: "arg-hub",
    areaLabel: "ARGs",
    tab: "arg-hub",
    argHubFocus: "famous",
    badge: "10 / Famous ARGs & Board",
    title: "Famous ARGs & Anonymous Dead-Drops",
    summary:
      "Launch iconic playable ARGs like Notpron, Cicada 3301, and Local 58, or switch to the Anonymous Board to post your own puzzle and verify solutions hashed in SHA-256.",
    tips: [
      "Famous ARGs cards include direct Practice in Lab buttons that match each puzzle's real mechanics.",
      "Anonymous Dead-Drops require no account; secret answers are hashed server-side and never exposed.",
    ],
    examples: [
      { label: "Archive", sample: "10 curated ARGs + live trailhead links" },
      { label: "Dead-Drops", sample: "Anonymous posting + SHA-256 solver checks" },
    ],
    tryChallenge: {
      prompt:
        "Check the first playable entry in the Famous ARGs Archive or inspect the Anonymous Board's starter Caesar dead-drop.",
      sampleInput: "Famous ARGs -> First classic web riddle entry",
      inputLabel: "Famous ARG or decoded starter phrase",
      placeholder: "Classic ARG title or phrase",
      acceptedAnswers: ["NOTPRON", "MIDNIGHT RELAY", "MIDNIGHTRELAY"],
      hint: "The first playable entry in the Famous ARGs archive is Notpron (and the first board dead-drop decodes to MIDNIGHT RELAY).",
      successNote:
        "Verified — jump into Famous ARGs or publish your own anonymous dead-drop anytime.",
    },
  },
  {
    id: "grader",
    areaLabel: "Grader",
    tab: "ai-grader",
    badge: "11 / Hybrid Grader",
    title: "Deterministic Proof + AI Fairness",
    summary:
      "Test your own ARG puzzles before publishing. Stage 1 mathematically proves solvability in Rust/WASM; Stage 2 scores Clue Fairness (0–100) and writes 3 progressive hints.",
    tips: [
      "Try presets like Caesar ARG, Runic Tablet, or Prompt Guard Test.",
      "Off-topic or prompt-injection attempts are blocked by the 3-layer crypto guard.",
    ],
    examples: [
      { label: "Stage 1", sample: "Rust/WASM verify_puzzle_solvability" },
      { label: "Stage 2", sample: "Llama 3.3 70B Fairness + 3 Hints" },
    ],
    tryChallenge: {
      prompt:
        "Select the Prompt Guard Test preset and check how the 3-layer guard responds to off-topic prompts.",
      sampleInput: "Preset: Prompt Guard Test -> Out-of-scope verdict",
      inputLabel: "Guard verdict",
      placeholder: "Guard scope verdict",
      acceptedAnswers: ["FALSE", "REFUSED", "OUT OF SCOPE"],
      hint: "Prompt Guard Test triggers a REFUSED / OUT OF SCOPE verdict (in_scope: false) from the crypto guard.",
      successNote:
        "Verified — the 3-layer guard refuses off-topic prompts while Stage 1 proves cipher math locally.",
    },
  },
];
