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

export interface WalkthroughExample {
  readonly label: string;
  readonly sample: string;
}

export interface WalkthroughStep {
  readonly id: string;
  readonly tab: AppTab;
  readonly cipherFocus?: WalkthroughCipherFocus;
  readonly signalFocus?: WalkthroughSignalFocus;
  readonly visualFocus?: WalkthroughVisualFocus;
  readonly logicFocus?: WalkthroughLogicFocus;
  readonly osintFocus?: WalkthroughOsintFocus;
  readonly badge: string;
  readonly title: string;
  readonly summary: string;
  readonly tips: readonly string[];
  readonly examples: readonly WalkthroughExample[];
}

export const WALKTHROUGH_STEPS: readonly WalkthroughStep[] = [
  {
    id: "workspace",
    tab: "overview",
    badge: "01 / Workspace",
    title: "Welcome to Eincryptor",
    summary:
      "Every cipher, signal analyzer, logic verifier, and file inspector runs locally in Rust/WASM and client-side DSP. Use the navigation bar to switch labs, toggle Detective Noir BGM, or replay this tour anytime.",
    tips: [
      "Green WASM READY badge confirms offline cryptographic & forensic verification is active.",
      "Click the BGM pill or slider icon in the header for detective ambience.",
    ],
    examples: [
      { label: "Offline Core", sample: "11 Ciphers + Signals + Logic + OSINT" },
      { label: "AI Grader", sample: "WASM Proof -> Llama 3.3 Fairness" },
    ],
  },
  {
    id: "substitution",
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
  },
  {
    id: "runic-railfence",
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
  },
  {
    id: "encodings",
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
  },
  {
    id: "morse-dtmf",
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
  },
  {
    id: "spectrogram-sstv",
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
  },
  {
    id: "visual-codes",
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
  },
  {
    id: "logic-lab",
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
  },
  {
    id: "osint-lab",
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
  },
  {
    id: "grader",
    tab: "ai-grader",
    badge: "10 / Hybrid Grader",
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
  },
];
