import type { StateTransition } from "@/types/forensics";

export interface NonogramPreset {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly width: number;
  readonly height: number;
  readonly rowClues: readonly (readonly number[])[];
  readonly colClues: readonly (readonly number[])[];
  readonly solution: readonly (readonly (0 | 1)[])[];
  readonly rewardCode: string;
  readonly loreHint: string;
}

export interface SudokuExtractionCell {
  readonly row: number;
  readonly col: number;
  readonly label: string;
}

export interface SudokuPreset {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly size: number;
  readonly boxRows: number;
  readonly boxCols: number;
  readonly clues: readonly (readonly number[])[];
  readonly solution: readonly (readonly number[])[];
  readonly extractionCells: readonly SudokuExtractionCell[];
  readonly formatReward: (digits: readonly string[]) => string;
  readonly rewardCode: string;
  readonly loreHint: string;
}

export interface SlidingTileMeta {
  readonly id: number;
  readonly glyph: string;
  readonly sublabel: string;
}

export interface SlidingPreset {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly size: number;
  readonly initialTiles: readonly number[];
  readonly tiles: readonly SlidingTileMeta[];
  readonly passphrase: string;
  readonly rewardCode: string;
  readonly loreHint: string;
}

export interface FragmentShard {
  readonly id: string;
  readonly glyph: string;
  readonly slotHint: string;
}

export interface FragmentSwapPreset {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly targetIds: readonly string[];
  readonly initialIds: readonly string[];
  readonly shards: readonly FragmentShard[];
  readonly decodedLabel: string;
  readonly rewardCode: string;
}

export interface StateNodeMeta {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly y: number;
}

export interface StateMachinePreset {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly start: string;
  readonly accept: string;
  readonly symbols: readonly string[];
  readonly states: readonly StateNodeMeta[];
  readonly transitions: readonly StateTransition[];
  readonly winningSequence: readonly string[];
  readonly failingSequence: readonly string[];
  readonly loreHint: string;
  readonly rewardCode: string;
}

export interface SequenceLockPreset {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly observedSequence: readonly number[];
  readonly targetDigits: readonly number[];
  readonly ruleHint: string;
  readonly rewardCode: string;
}

export interface SequenceLockCheck {
  readonly solved: boolean;
  readonly matchedCount: number;
  readonly digitMatches: readonly boolean[];
}

export const NONOGRAM_PRESETS: readonly NonogramPreset[] = [
  {
    id: "keyhole-sigil",
    title: "Keyhole Sigil",
    subtitle: "5x5 Vault Escutcheon",
    width: 5,
    height: 5,
    rowClues: [[3], [2, 2], [3], [1], [3]],
    colClues: [[1], [3, 1], [1, 3], [3, 1], [1]],
    solution: [
      [0, 1, 1, 1, 0],
      [1, 1, 0, 1, 1],
      [0, 1, 1, 1, 0],
      [0, 0, 1, 0, 0],
      [0, 1, 1, 1, 0],
    ],
    rewardCode: "N 51° 30' / LOCK-492",
    loreHint:
      "Shade the central bore and outer tumblers to reconstruct the brass vault keyhole.",
  },
  {
    id: "raccoon-mask",
    title: "Raccoon Mask",
    subtitle: "7x7 Courier Emblem",
    width: 7,
    height: 7,
    rowClues: [
      [2, 2],
      [1, 3, 1],
      [3, 3],
      [1, 3, 1],
      [3, 3],
      [1, 1, 1],
      [3],
    ],
    colClues: [
      [5],
      [1, 1, 2],
      [4, 1],
      [1, 1, 2],
      [4, 1],
      [1, 1, 2],
      [5],
    ],
    solution: [
      [1, 1, 0, 0, 0, 1, 1],
      [1, 0, 1, 1, 1, 0, 1],
      [1, 1, 1, 0, 1, 1, 1],
      [1, 0, 1, 1, 1, 0, 1],
      [1, 1, 1, 0, 1, 1, 1],
      [0, 1, 0, 1, 0, 1, 0],
      [0, 0, 1, 1, 1, 0, 0],
    ],
    rewardCode: "W 00° 07' / MASK-707",
    loreHint:
      "Symmetric ears frame the twin eye cutouts; start from the solid five-cell outer edges.",
  },
  {
    id: "signal-tower",
    title: "Signal Tower",
    subtitle: "7x7 Numbers Station Mast",
    width: 7,
    height: 7,
    rowClues: [
      [1, 1, 1],
      [1, 1, 1],
      [3],
      [1],
      [3],
      [1, 1, 1],
      [7],
    ],
    colClues: [
      [1, 1],
      [1, 2],
      [1, 1, 1],
      [7],
      [1, 1, 1],
      [1, 2],
      [1, 1],
    ],
    solution: [
      [1, 0, 0, 1, 0, 0, 1],
      [0, 1, 0, 1, 0, 1, 0],
      [0, 0, 1, 1, 1, 0, 0],
      [0, 0, 0, 1, 0, 0, 0],
      [0, 0, 1, 1, 1, 0, 0],
      [0, 1, 0, 1, 0, 1, 0],
      [1, 1, 1, 1, 1, 1, 1],
    ],
    rewardCode: "FREQ 4625 kHz / TOWER-88",
    loreHint:
      "Anchor the full seven-cell spine and baseplate first, then map the radiating wave arcs.",
  },
];

export const SUDOKU_PRESETS: readonly SudokuPreset[] = [
  {
    id: "vault-sector-4x4",
    title: "Vault Sector 4x4",
    subtitle: "2x2 Box PIN Extractor",
    size: 4,
    boxRows: 2,
    boxCols: 2,
    clues: [
      [1, 0, 3, 0],
      [0, 4, 0, 2],
      [2, 0, 4, 0],
      [0, 3, 0, 1],
    ],
    solution: [
      [1, 2, 3, 4],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1],
    ],
    extractionCells: [
      { row: 0, col: 3, label: "P1" },
      { row: 1, col: 0, label: "P2" },
      { row: 2, col: 1, label: "P3" },
      { row: 3, col: 2, label: "P4" },
    ],
    formatReward: (digits) => `PIN ${digits.join("-")}`,
    rewardCode: "PIN 4-3-1-2 / VAULT-04",
    loreHint:
      "Each row, column, and 2x2 chamber holds 1 through 4 once. Highlighted cells P1 to P4 form the vault PIN.",
  },
  {
    id: "observatory-6x6",
    title: "Observatory 6x6",
    subtitle: "2x3 Box Coordinate Grid",
    size: 6,
    boxRows: 2,
    boxCols: 3,
    clues: [
      [1, 2, 0, 4, 0, 6],
      [0, 5, 6, 0, 2, 3],
      [2, 0, 0, 5, 6, 0],
      [5, 6, 4, 0, 3, 1],
      [3, 1, 2, 6, 0, 0],
      [6, 0, 5, 3, 1, 2],
    ],
    solution: [
      [1, 2, 3, 4, 5, 6],
      [4, 5, 6, 1, 2, 3],
      [2, 3, 1, 5, 6, 4],
      [5, 6, 4, 2, 3, 1],
      [3, 1, 2, 6, 4, 5],
      [6, 4, 5, 3, 1, 2],
    ],
    extractionCells: [
      { row: 0, col: 4, label: "C1" },
      { row: 1, col: 0, label: "C2" },
      { row: 2, col: 2, label: "C3" },
      { row: 3, col: 3, label: "C4" },
      { row: 4, col: 5, label: "C5" },
      { row: 5, col: 1, label: "C6" },
    ],
    formatReward: (digits) =>
      `N ${digits[0] ?? "_"}${digits[1] ?? "_"}° ${digits[2] ?? "_"}${digits[3] ?? "_"}' ${digits[4] ?? "_"}${digits[5] ?? "_"}"`,
    rewardCode: "N 54° 12' 54\" / OBS-06",
    loreHint:
      "Fill every row, column, and 2x3 dome sector with digits 1 through 6 to resolve GPS coordinates C1 through C6.",
  },
];

export const SLIDING_PRESETS: readonly SlidingPreset[] = [
  {
    id: "cipher-fragment-alpha",
    title: "Cipher Fragment Alpha",
    subtitle: "3x3 Passphrase Tiles",
    size: 3,
    initialTiles: [1, 3, 5, 4, 2, 6, 7, 0, 8],
    tiles: [
      { id: 1, glyph: "V", sublabel: "01" },
      { id: 2, glyph: "A", sublabel: "02" },
      { id: 3, glyph: "U", sublabel: "03" },
      { id: 4, glyph: "L", sublabel: "04" },
      { id: 5, glyph: "T", sublabel: "05" },
      { id: 6, glyph: "K", sublabel: "06" },
      { id: 7, glyph: "E", sublabel: "07" },
      { id: 8, glyph: "Y", sublabel: "08" },
    ],
    passphrase: "VAULTKEY",
    rewardCode: "VAULTKEY | SECTOR-01",
    loreHint:
      "Slide adjacent cipher plates into the empty socket until 01 through 08 read left-to-right.",
  },
  {
    id: "obsidian-seal",
    title: "Obsidian Seal",
    subtitle: "3x3 Runic Fragment Matrix",
    size: 3,
    initialTiles: [5, 1, 3, 2, 0, 6, 4, 7, 8],
    tiles: [
      { id: 1, glyph: "ᚾ", sublabel: "N" },
      { id: 2, glyph: "ᛁ", sublabel: "I" },
      { id: 3, glyph: "ᚷ", sublabel: "G" },
      { id: 4, glyph: "ᚺ", sublabel: "H" },
      { id: 5, glyph: "ᛏ", sublabel: "T" },
      { id: 6, glyph: "ᚲ", sublabel: "K" },
      { id: 7, glyph: "ᛖ", sublabel: "E" },
      { id: 8, glyph: "ᛃ", sublabel: "Y" },
    ],
    passphrase: "NIGHTKEY",
    rewardCode: "NIGHTKEY | SEAL-09",
    loreHint:
      "Align the eight Elder Futhark seal tiles in ascending order with the blank socket at bottom-right.",
  },
];

export const FRAGMENT_SWAP_PRESETS: readonly FragmentSwapPreset[] = [
  {
    id: "hex-beacon-shards",
    title: "Hex Beacon Shards",
    subtitle: "ASCII Coordinate Reassembly",
    targetIds: ["s1", "s2", "s3", "s4", "s5", "s6"],
    initialIds: ["s4", "s2", "s6", "s1", "s5", "s3"],
    shards: [
      { id: "s1", glyph: "4E", slotHint: "N" },
      { id: "s2", glyph: "35", slotHint: "5" },
      { id: "s3", glyph: "31", slotHint: "1" },
      { id: "s4", glyph: "2D", slotHint: "-" },
      { id: "s5", glyph: "57", slotHint: "W" },
      { id: "s6", glyph: "30", slotHint: "0" },
    ],
    decodedLabel: "N51-W0",
    rewardCode: "BEACON N51-W0 | HEX-SYNC",
  },
  {
    id: "runic-cipher-shards",
    title: "Runic Cipher Shards",
    subtitle: "Six-Glyph Key Alignment",
    targetIds: ["r1", "r2", "r3", "r4", "r5", "r6"],
    initialIds: ["r3", "r6", "r1", "r5", "r2", "r4"],
    shards: [
      { id: "r1", glyph: "ᚲ", slotHint: "C" },
      { id: "r2", glyph: "ᛁ", slotHint: "I" },
      { id: "r3", glyph: "ᛈ", slotHint: "P" },
      { id: "r4", glyph: "ᚺ", slotHint: "H" },
      { id: "r5", glyph: "ᛖ", slotHint: "E" },
      { id: "r6", glyph: "ᚱ", slotHint: "R" },
    ],
    decodedLabel: "CIPHER",
    rewardCode: "KEY CIPHER | RUNE-SYNC",
  },
];

export const STATE_MACHINE_PRESETS: readonly StateMachinePreset[] = [
  {
    id: "substation-relay-gate",
    title: "Substation Relay Gate",
    subtitle: "5-State Signal Handshake",
    start: "S0",
    accept: "S4",
    symbols: ["A", "B", "C"],
    states: [
      { id: "S0", label: "IDLE", x: 56, y: 110 },
      { id: "S1", label: "CARRIER", x: 172, y: 54 },
      { id: "S2", label: "PHASE", x: 292, y: 110 },
      { id: "S3", label: "ARMED", x: 412, y: 54 },
      { id: "S4", label: "OPEN", x: 524, y: 110 },
    ],
    transitions: [
      { from: "S0", symbol: "A", to: "S1" },
      { from: "S0", symbol: "B", to: "S0" },
      { from: "S1", symbol: "B", to: "S2" },
      { from: "S1", symbol: "A", to: "S1" },
      { from: "S1", symbol: "C", to: "S0" },
      { from: "S2", symbol: "C", to: "S3" },
      { from: "S2", symbol: "A", to: "S1" },
      { from: "S3", symbol: "A", to: "S4" },
      { from: "S3", symbol: "B", to: "S2" },
      { from: "S3", symbol: "C", to: "S0" },
      { from: "S4", symbol: "A", to: "S4" },
      { from: "S4", symbol: "B", to: "S4" },
      { from: "S4", symbol: "C", to: "S4" },
    ],
    winningSequence: ["A", "B", "C", "A"],
    failingSequence: ["A", "B", "B"],
    loreHint:
      "Feed signal pulses from S0 to reach accept state S4 without triggering an undefined halt edge.",
    rewardCode: "RELAY-OPEN | SUB-04",
  },
  {
    id: "dead-drop-airlock",
    title: "Dead-Drop Airlock",
    subtitle: "5-State Containment Protocol",
    start: "S0",
    accept: "S4",
    symbols: ["A", "B", "C"],
    states: [
      { id: "S0", label: "SEALED", x: 56, y: 110 },
      { id: "S1", label: "PRESSURE", x: 172, y: 162 },
      { id: "S2", label: "BEACON", x: 292, y: 110 },
      { id: "S3", label: "VERIFY", x: 412, y: 162 },
      { id: "S4", label: "CLEAR", x: 524, y: 110 },
    ],
    transitions: [
      { from: "S0", symbol: "C", to: "S1" },
      { from: "S0", symbol: "A", to: "S0" },
      { from: "S1", symbol: "A", to: "S2" },
      { from: "S1", symbol: "C", to: "S0" },
      { from: "S2", symbol: "B", to: "S3" },
      { from: "S2", symbol: "A", to: "S1" },
      { from: "S2", symbol: "C", to: "S0" },
      { from: "S3", symbol: "B", to: "S4" },
      { from: "S3", symbol: "C", to: "S1" },
      { from: "S4", symbol: "A", to: "S4" },
      { from: "S4", symbol: "B", to: "S4" },
      { from: "S4", symbol: "C", to: "S4" },
    ],
    winningSequence: ["C", "A", "B", "B"],
    failingSequence: ["C", "B"],
    loreHint:
      "Initiate containment equalization on channel C, authenticate beacon handshakes, and double-latch B.",
    rewardCode: "AIRLOCK-CLEAR | DROP-17",
  },
];

export const SEQUENCE_LOCK_PRESETS: readonly SequenceLockPreset[] = [
  {
    id: "fibonacci-mod10-vault",
    title: "Fibonacci-Mod Vault Dial",
    subtitle: "Recursive Mod-10 Tumbler",
    observedSequence: [1, 1, 2, 3, 5, 8],
    targetDigits: [3, 1, 4, 5],
    ruleHint:
      "Each next digit equals the sum of the previous two digits modulo 10.",
    rewardCode: "N 31° 45' / FIB-MOD10",
  },
  {
    id: "prime-delta-beacon",
    title: "Prime-Delta Beacon Dial",
    subtitle: "Consecutive Prime Gaps",
    observedSequence: [1, 2, 2, 4, 2, 4],
    targetDigits: [2, 4, 6, 2],
    ruleHint:
      "Enter the next four gaps between consecutive primes following 17 (19, 23, 29, 31).",
    rewardCode: "FREQ 2462 kHz / PRIME-DELTA",
  },
];

export function verifySequenceLock(
  preset: SequenceLockPreset,
  digits: readonly number[]
): SequenceLockCheck {
  const digitMatches = preset.targetDigits.map(
    (target, idx) => digits[idx] === target
  );
  const matchedCount = digitMatches.filter(Boolean).length;
  return {
    solved:
      digits.length === preset.targetDigits.length &&
      matchedCount === preset.targetDigits.length,
    matchedCount,
    digitMatches,
  };
}

export function extractSudokuDigits(
  preset: SudokuPreset,
  grid: readonly (readonly number[])[]
): readonly string[] {
  return preset.extractionCells.map(({ row, col }) => {
    const val = grid[row]?.[col] ?? 0;
    return val > 0 ? String(val) : "_";
  });
}

export function getLegalSlidingNeighbors(
  blankIndex: number,
  size: number
): readonly number[] {
  const row = Math.floor(blankIndex / size);
  const col = blankIndex % size;
  const neighbors: number[] = [];
  if (row > 0) {
    neighbors.push(blankIndex - size);
  }
  if (row < size - 1) {
    neighbors.push(blankIndex + size);
  }
  if (col > 0) {
    neighbors.push(blankIndex - 1);
  }
  if (col < size - 1) {
    neighbors.push(blankIndex + 1);
  }
  return neighbors;
}

export function isSolvedSlidingBoard(
  tiles: readonly number[],
  size: number
): boolean {
  const total = size * size;
  if (tiles.length !== total) {
    return false;
  }
  for (let i = 0; i < total - 1; i += 1) {
    if (tiles[i] !== i + 1) {
      return false;
    }
  }
  return tiles[total - 1] === 0;
}

export function shuffleSlidingViaLegalMoves(
  size: number,
  steps: number,
  rng: () => number = Math.random
): readonly number[] {
  const total = size * size;
  const board: number[] = Array.from({ length: total }, (_, idx) =>
    idx === total - 1 ? 0 : idx + 1
  );
  let blankIndex = total - 1;
  let previousBlank = -1;
  const clampedSteps = Math.max(4, Math.floor(steps));

  for (let step = 0; step < clampedSteps; step += 1) {
    const candidates = getLegalSlidingNeighbors(blankIndex, size).filter(
      (idx) => idx !== previousBlank
    );
    const pool =
      candidates.length > 0
        ? candidates
        : getLegalSlidingNeighbors(blankIndex, size);
    const pickIndex = Math.floor(rng() * pool.length);
    const swapWith = pool[pickIndex];
    if (swapWith === undefined) {
      continue;
    }
    const movedTile = board[swapWith];
    if (movedTile === undefined) {
      continue;
    }
    board[blankIndex] = movedTile;
    board[swapWith] = 0;
    previousBlank = blankIndex;
    blankIndex = swapWith;
  }

  if (isSolvedSlidingBoard(board, size)) {
    const fallbackNeighbors = getLegalSlidingNeighbors(blankIndex, size);
    const first = fallbackNeighbors[0];
    if (first !== undefined) {
      const movedTile = board[first];
      if (movedTile !== undefined) {
        board[blankIndex] = movedTile;
        board[first] = 0;
      }
    }
  }

  return board;
}
