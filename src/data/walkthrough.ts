import type { AppTab } from "@/types/navigation";

export type WalkthroughCipherFocus = "caesar" | "runic" | "hex";
export type WalkthroughVisualFocus = "braille" | "fingerspelling";

export interface WalkthroughExample {
  readonly label: string;
  readonly sample: string;
}

export interface WalkthroughStep {
  readonly id: string;
  readonly tab: AppTab;
  readonly cipherFocus?: WalkthroughCipherFocus;
  readonly visualFocus?: WalkthroughVisualFocus;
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
      "Every cipher runs locally inside compiled Rust/WASM for exact offline decoding. Use the top bar to switch modules, toggle Detective Noir BGM, or re-open this tour anytime.",
    tips: [
      "Green WASM READY badge confirms offline decoding is active.",
      "Click the BGM pill or slider icon in the header for detective ambience.",
    ],
    examples: [
      { label: "Offline Core", sample: "11 Ciphers + Braille + Morse" },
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
      "A1Z26 maps A=1 through Z=26 separated by hyphens or spaces.",
      "Click Swap after decoding layer one to feed the result straight into the next cipher.",
    ],
    examples: [
      { label: "Hex", sample: "4F 42 53 49 44 49 41 4E -> OBSIDIAN" },
      { label: "Binary", sample: "01000001 01010010 01000111 -> ARG" },
    ],
  },
  {
    id: "morse",
    tab: "morse-tapper",
    badge: "05 / Web Audio CW",
    title: "Tactile Morse Tapper",
    summary:
      "Tap the keyer pad or press Spacebar to transmit dots and dashes with live 650 Hz audio synthesis and instant WASM decoding.",
    tips: [
      "Hold <= 180 ms for a dot (.), or > 180 ms for a dash (-).",
      "Pause 650 ms to finish a letter, or tap Word Break (/) between words.",
      "Tap any glyph on the ITU cheat sheet to hear its tone and append it.",
    ],
    examples: [
      { label: "SOS", sample: "... --- ..." },
      { label: "Word Gap", sample: "... --- ... / .- .-. --." },
    ],
  },
  {
    id: "braille",
    tab: "visual-codes",
    visualFocus: "braille",
    badge: "06 / 6-Dot Tactile",
    title: "Interactive Braille Matrix",
    summary:
      "Toggle raised dots 1-6 to resolve Grade 1 Braille characters via Rust bitmask lookup and assemble complete words.",
    tips: [
      "Left column is Dots 1, 2, 3; right column is Dots 4, 5, 6.",
      "Tap Append Cell to add each resolved letter to the Braille Word Builder.",
    ],
    examples: [
      { label: "Dots 1-2-5", sample: "⠓ (0b010011) -> H" },
      { label: "Word", sample: "⠓⠑⠇⠇⠕ -> HELLO" },
    ],
  },
  {
    id: "fingerspelling",
    tab: "visual-codes",
    visualFocus: "fingerspelling",
    badge: "07 / Manual Alphabet",
    title: "ASL & FSL Fingerspelling",
    summary:
      "Switch to ASL / FSL Signs inside Visual Codes to compare American Sign Language and Filipino Sign Language handshapes.",
    tips: [
      "Toggle FSL to unlock native Ñ and the Filipino NG digraph.",
      "Type any word in the Interactive Word Speller to view its sign sequence.",
    ],
    examples: [
      { label: "ASL", sample: "26 one-handed letters (A-Z)" },
      { label: "FSL", sample: "28 glyphs including Ñ and NG" },
    ],
  },
  {
    id: "grader",
    tab: "ai-grader",
    badge: "08 / Hybrid Grader",
    title: "Deterministic Proof + AI Fairness",
    summary:
      "Test your own ARG puzzles before publishing. Stage 1 mathematically proves solvability in Rust/WASM; Stage 2 scores Clue Fairness (0-100) and writes 3 progressive hints.",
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
