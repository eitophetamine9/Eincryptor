export interface MorseCheatEntry {
  readonly symbol: string;
  readonly code: string;
}

export const MORSE_CHEAT_SHEET: readonly MorseCheatEntry[] = [
  { symbol: "A", code: ".-" },
  { symbol: "B", code: "-..." },
  { symbol: "C", code: "-.-." },
  { symbol: "D", code: "-.." },
  { symbol: "E", code: "." },
  { symbol: "F", code: "..-." },
  { symbol: "G", code: "--." },
  { symbol: "H", code: "...." },
  { symbol: "I", code: ".." },
  { symbol: "J", code: ".---" },
  { symbol: "K", code: "-.-" },
  { symbol: "L", code: ".-.." },
  { symbol: "M", code: "--" },
  { symbol: "N", code: "-." },
  { symbol: "O", code: "---" },
  { symbol: "P", code: ".--." },
  { symbol: "Q", code: "--.-" },
  { symbol: "R", code: ".-." },
  { symbol: "S", code: "..." },
  { symbol: "T", code: "-" },
  { symbol: "U", code: "..-" },
  { symbol: "V", code: "...-" },
  { symbol: "W", code: ".--" },
  { symbol: "X", code: "-..-" },
  { symbol: "Y", code: "-.--" },
  { symbol: "Z", code: "--.." },
  { symbol: "0", code: "-----" },
  { symbol: "1", code: ".----" },
  { symbol: "2", code: "..---" },
  { symbol: "3", code: "...--" },
  { symbol: "4", code: "....-" },
  { symbol: "5", code: "....." },
  { symbol: "6", code: "-...." },
  { symbol: "7", code: "--..." },
  { symbol: "8", code: "---.." },
  { symbol: "9", code: "----." },
];

export interface BrailleReferenceEntry {
  readonly letter: string;
  readonly bits: number;
}

export const BRAILLE_REFERENCE: readonly BrailleReferenceEntry[] = [
  { letter: "A", bits: 0x01 },
  { letter: "B", bits: 0x03 },
  { letter: "C", bits: 0x09 },
  { letter: "D", bits: 0x19 },
  { letter: "E", bits: 0x11 },
  { letter: "F", bits: 0x0b },
  { letter: "G", bits: 0x1b },
  { letter: "H", bits: 0x13 },
  { letter: "I", bits: 0x0a },
  { letter: "J", bits: 0x1a },
  { letter: "K", bits: 0x05 },
  { letter: "L", bits: 0x07 },
  { letter: "M", bits: 0x0d },
  { letter: "N", bits: 0x1d },
  { letter: "O", bits: 0x15 },
  { letter: "P", bits: 0x0f },
  { letter: "Q", bits: 0x1f },
  { letter: "R", bits: 0x17 },
  { letter: "S", bits: 0x0e },
  { letter: "T", bits: 0x1e },
  { letter: "U", bits: 0x25 },
  { letter: "V", bits: 0x27 },
  { letter: "W", bits: 0x3a },
  { letter: "X", bits: 0x2d },
  { letter: "Y", bits: 0x3d },
  { letter: "Z", bits: 0x35 },
];
