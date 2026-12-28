export type AppTab =
  | "overview"
  | "cipher-lab"
  | "morse-tapper"
  | "visual-codes"
  | "ai-grader";

export interface NavItem {
  readonly id: AppTab;
  readonly label: string;
  readonly shortLabel: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { id: "overview", label: "Overview", shortLabel: "Home" },
  { id: "cipher-lab", label: "Cipher Lab", shortLabel: "Ciphers" },
  { id: "morse-tapper", label: "Morse Tapper", shortLabel: "Morse" },
  { id: "visual-codes", label: "Visual Codes", shortLabel: "Visual" },
  { id: "ai-grader", label: "AI Grader", shortLabel: "Grader" },
];
