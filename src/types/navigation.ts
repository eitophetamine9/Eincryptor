export type AppTab =
  | "overview"
  | "cipher-lab"
  | "signal-lab"
  | "visual-codes"
  | "logic-lab"
  | "osint-lab"
  | "arg-hub"
  | "ai-grader";

export interface NavItem {
  readonly id: AppTab;
  readonly label: string;
  readonly shortLabel: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { id: "overview", label: "Overview", shortLabel: "Home" },
  { id: "cipher-lab", label: "Cipher Lab", shortLabel: "Ciphers" },
  { id: "signal-lab", label: "Signals", shortLabel: "Signals" },
  { id: "visual-codes", label: "Visual Codes", shortLabel: "Visual" },
  { id: "logic-lab", label: "Logic Lab", shortLabel: "Logic" },
  { id: "osint-lab", label: "OSINT Lab", shortLabel: "OSINT" },
  { id: "arg-hub", label: "ARG Hub", shortLabel: "ARGs" },
  { id: "ai-grader", label: "AI Grader", shortLabel: "Grader" },
];
