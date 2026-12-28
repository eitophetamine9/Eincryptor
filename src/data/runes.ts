export interface RuneReferenceEntry {
  readonly rune: string;
  readonly latin: string;
  readonly name: string;
}

export const ELDER_FUTHARK_RUNES: readonly RuneReferenceEntry[] = [
  { rune: "ᚠ", latin: "F", name: "Fehu" },
  { rune: "ᚢ", latin: "U", name: "Uruz" },
  { rune: "ᚦ", latin: "TH", name: "Thurisaz" },
  { rune: "ᚨ", latin: "A", name: "Ansuz" },
  { rune: "ᚱ", latin: "R", name: "Raidho" },
  { rune: "ᚲ", latin: "K", name: "Kenaz" },
  { rune: "ᚷ", latin: "G", name: "Gebo" },
  { rune: "ᚹ", latin: "W", name: "Wunjo" },
  { rune: "ᚺ", latin: "H", name: "Hagalaz" },
  { rune: "ᚾ", latin: "N", name: "Naudiz" },
  { rune: "ᛁ", latin: "I", name: "Isa" },
  { rune: "ᛃ", latin: "J", name: "Jera" },
  { rune: "ᛇ", latin: "EI", name: "Eihwaz" },
  { rune: "ᛈ", latin: "P", name: "Perthro" },
  { rune: "ᛉ", latin: "Z", name: "Algiz" },
  { rune: "ᛊ", latin: "S", name: "Sowilo" },
  { rune: "ᛏ", latin: "T", name: "Tiwaz" },
  { rune: "ᛒ", latin: "B", name: "Berkano" },
  { rune: "ᛖ", latin: "E", name: "Ehwaz" },
  { rune: "ᛗ", latin: "M", name: "Mannaz" },
  { rune: "ᛚ", latin: "L", name: "Laguz" },
  { rune: "ᛜ", latin: "NG", name: "Ingwaz" },
  { rune: "ᛞ", latin: "D", name: "Dagaz" },
  { rune: "ᛟ", latin: "O", name: "Othala" },
];
