"use client";

import {
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Delete,
  Grid3X3,
  KeyRound,
  Lightbulb,
  Lock,
  Puzzle,
  RotateCcw,
  Shuffle,
  Sparkles,
  Unlock,
  X,
} from "lucide-react";
import { useReducedMotion } from "framer-motion";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { ObsidianCard } from "@/components/layout/ObsidianCard";
import {
  FRAGMENT_SWAP_PRESETS,
  NONOGRAM_PRESETS,
  SEQUENCE_LOCK_PRESETS,
  SLIDING_PRESETS,
  STATE_MACHINE_PRESETS,
  SUDOKU_PRESETS,
  extractSudokuDigits,
  getLegalSlidingNeighbors,
  shuffleSlidingViaLegalMoves,
  verifySequenceLock,
  type FragmentSwapPreset,
  type NonogramPreset,
  type SequenceLockPreset,
  type SlidingPreset,
  type StateMachinePreset,
  type SudokuPreset,
} from "@/data/logic-puzzles";
import type { WasmEngineState } from "@/hooks/useWasmEngine";
import type { EincryptorEngine } from "@/lib/wasm-shared";
import type {
  NonogramCheck,
  SlidingCheck,
  StateMachineResult,
  SudokuCheck,
} from "@/types/forensics";

export type LogicLabMode = "nonogram" | "sudoku" | "tiles" | "state-machine";

interface LogicLabViewProps {
  readonly engineState: WasmEngineState;
  readonly guidedMode?: LogicLabMode;
}

type NonogramCellState = 0 | 1 | 2;

interface SlidingBoardState {
  readonly tiles: readonly number[];
  readonly moves: number;
}

const MODE_TABS: readonly {
  readonly id: LogicLabMode;
  readonly label: string;
}[] = [
  { id: "nonogram", label: "Nonogram Grid" },
  { id: "sudoku", label: "Sudoku Lock" },
  { id: "tiles", label: "Tile Fragments" },
  { id: "state-machine", label: "State Machine" },
];

function createEmptyNonogramGrid(
  height: number,
  width: number
): NonogramCellState[][] {
  return Array.from({ length: height }, () =>
    Array.from({ length: width }, (): NonogramCellState => 0)
  );
}

function createSolvedSlidingTiles(size: number): readonly number[] {
  const total = size * size;
  return Array.from({ length: total }, (_, idx) =>
    idx === total - 1 ? 0 : idx + 1
  );
}

function cloneNumberMatrix(
  matrix: readonly (readonly number[])[]
): number[][] {
  return matrix.map((row) => [...row]);
}

function findFirstEditableCell(
  clues: readonly (readonly number[])[]
): { readonly row: number; readonly col: number } | null {
  for (let r = 0; r < clues.length; r += 1) {
    const row = clues[r];
    if (!row) {
      continue;
    }
    for (let c = 0; c < row.length; c += 1) {
      if (row[c] === 0) {
        return { row: r, col: c };
      }
    }
  }
  return null;
}

interface NonogramPanelProps {
  readonly engine: EincryptorEngine | null;
  readonly reducedMotion: boolean;
}

function NonogramPanel({ engine, reducedMotion }: NonogramPanelProps) {
  const firstPreset = NONOGRAM_PRESETS[0];
  const [presetId, setPresetId] = useState<string>(
    firstPreset ? firstPreset.id : "keyhole-sigil"
  );

  const preset: NonogramPreset | undefined = useMemo(
    () => NONOGRAM_PRESETS.find((item) => item.id === presetId) ?? firstPreset,
    [presetId, firstPreset]
  );

  const [grid, setGrid] = useState<NonogramCellState[][]>(() =>
    preset
      ? createEmptyNonogramGrid(preset.height, preset.width)
      : createEmptyNonogramGrid(5, 5)
  );

  const handleSelectPreset = (next: NonogramPreset) => {
    setPresetId(next.id);
    setGrid(createEmptyNonogramGrid(next.height, next.width));
  };

  const binaryGrid = useMemo(
    () => grid.map((row) => row.map((cell) => (cell === 1 ? 1 : 0))),
    [grid]
  );

  const check: NonogramCheck | null = useMemo(() => {
    if (!engine || !preset) {
      return null;
    }
    const res = engine.verifyNonogram(
      binaryGrid,
      preset.rowClues,
      preset.colClues
    );
    return res.ok ? res.value : null;
  }, [binaryGrid, engine, preset]);

  const cycleCell = (rowIdx: number, colIdx: number) => {
    setGrid((prev) =>
      prev.map((row, r) =>
        r !== rowIdx
          ? row
          : row.map((cell, c) => {
              if (c !== colIdx) {
                return cell;
              }
              if (cell === 0) {
                return 1;
              }
              if (cell === 1) {
                return 2;
              }
              return 0;
            })
      )
    );
  };

  const markCross = (
    event: MouseEvent<HTMLButtonElement>,
    rowIdx: number,
    colIdx: number
  ) => {
    event.preventDefault();
    setGrid((prev) =>
      prev.map((row, r) =>
        r !== rowIdx
          ? row
          : row.map((cell, c) => {
              if (c !== colIdx) {
                return cell;
              }
              return cell === 2 ? 0 : 2;
            })
      )
    );
  };

  const revealHint = () => {
    if (!preset) {
      return;
    }
    setGrid((prev) => {
      let targetRow = -1;
      let targetCol = -1;
      let targetValue: NonogramCellState = 1;

      for (let r = 0; r < preset.height && targetRow === -1; r += 1) {
        for (let c = 0; c < preset.width; c += 1) {
          const solCell = preset.solution[r]?.[c];
          const curCell = prev[r]?.[c];
          if (solCell === 1 && curCell !== 1) {
            targetRow = r;
            targetCol = c;
            targetValue = 1;
            break;
          }
        }
      }

      if (targetRow === -1) {
        for (let r = 0; r < preset.height && targetRow === -1; r += 1) {
          for (let c = 0; c < preset.width; c += 1) {
            const solCell = preset.solution[r]?.[c];
            const curCell = prev[r]?.[c];
            if (solCell === 0 && curCell === 1) {
              targetRow = r;
              targetCol = c;
              targetValue = 2;
              break;
            }
          }
        }
      }

      if (targetRow === -1) {
        return prev;
      }

      return prev.map((row, r) =>
        r !== targetRow
          ? row
          : row.map((cell, c) => (c === targetCol ? targetValue : cell))
      );
    });
  };

  if (!preset) {
    return null;
  }

  const matchedRows = check ? check.row_matches.filter(Boolean).length : 0;
  const matchedCols = check ? check.col_matches.filter(Boolean).length : 0;
  const solved = check?.solved ?? false;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {NONOGRAM_PRESETS.map((item) => {
          const active = item.id === preset.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectPreset(item)}
              className={[
                "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-xs font-medium",
                reducedMotion ? "" : "transition-colors",
                active
                  ? "border-white bg-white text-black"
                  : "border-white/[0.08] bg-[#0a0a0a] text-zinc-300 hover:border-white/[0.22] hover:text-white",
              ].join(" ")}
            >
              <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{item.title}</span>
              <span
                className={[
                  "font-mono text-[10px]",
                  active ? "text-black/70" : "text-zinc-500",
                ].join(" ")}
              >
                {item.width}x{item.height}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ObsidianCard className="lg:col-span-8">
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase">
                  {preset.subtitle}
                </span>
                <h2 className="mt-0.5 text-lg font-semibold text-white">
                  {preset.title}
                </h2>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="rounded-full border border-white/[0.08] bg-[#111111] px-3 py-1 text-zinc-300">
                  ROWS {matchedRows}/{preset.height}
                </span>
                <span className="rounded-full border border-white/[0.08] bg-[#111111] px-3 py-1 text-zinc-300">
                  COLS {matchedCols}/{preset.width}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="inline-block rounded-2xl border border-white/[0.08] bg-[#111111] p-2.5 sm:p-4">
                <div
                  className="grid gap-1 sm:gap-1.5"
                  style={{
                    gridTemplateColumns: `minmax(52px, auto) repeat(${preset.width}, 44px)`,
                  }}
                >
                  <div className="sticky left-0 z-10 flex items-end justify-end bg-[#111111] pb-1 pr-1.5 font-mono text-[10px] text-zinc-600">
                    TAP / X
                  </div>

                  {preset.colClues.map((clue, colIdx) => {
                    const matched = check?.col_matches[colIdx] ?? false;
                    return (
                      <div
                        key={`col-clue-${colIdx}`}
                        className={[
                          "flex min-h-14 flex-col items-center justify-end gap-0.5 rounded-xl border px-1 py-1.5 font-mono text-xs font-semibold",
                          matched
                            ? "border-emerald-400/30 bg-emerald-400/10 text-[#4ade80]"
                            : "border-white/[0.06] bg-black/60 text-zinc-300",
                        ].join(" ")}
                      >
                        {clue.length === 0 ? (
                          <span>0</span>
                        ) : (
                          clue.map((run, idx) => (
                            <span key={`c-${colIdx}-${idx}`} className="leading-tight">
                              {run}
                            </span>
                          ))
                        )}
                      </div>
                    );
                  })}

                  {preset.rowClues.map((clue, rowIdx) => {
                    const rowMatched = check?.row_matches[rowIdx] ?? false;
                    return (
                      <div key={`row-wrap-${rowIdx}`} className="contents">
                        <div
                          className={[
                            "sticky left-0 z-10 flex min-h-11 items-center justify-end gap-1 rounded-xl border bg-[#111111] px-2 font-mono text-xs font-semibold",
                            rowMatched
                              ? "border-emerald-400/30 text-[#4ade80] shadow-[inset_0_0_0_999px_rgba(74,222,128,0.1)]"
                              : "border-white/[0.06] text-zinc-300 shadow-[inset_0_0_0_999px_rgba(0,0,0,0.45)]",
                          ].join(" ")}
                        >
                          {clue.length === 0 ? (
                            <span>0</span>
                          ) : (
                            clue.map((run, idx) => (
                              <span key={`r-${rowIdx}-${idx}`}>{run}</span>
                            ))
                          )}
                        </div>

                        {Array.from({ length: preset.width }, (_, colIdx) => {
                          const cellState = grid[rowIdx]?.[colIdx] ?? 0;
                          const stateLabel =
                            cellState === 1
                              ? "filled"
                              : cellState === 2
                                ? "crossed"
                                : "empty";
                          return (
                            <button
                              key={`cell-${rowIdx}-${colIdx}`}
                              type="button"
                              aria-label={`Row ${rowIdx + 1} Column ${colIdx + 1}: ${stateLabel}`}
                              aria-pressed={cellState === 1}
                              onClick={() => cycleCell(rowIdx, colIdx)}
                              onContextMenu={(event) =>
                                markCross(event, rowIdx, colIdx)
                              }
                              className={[
                                "flex h-11 w-11 items-center justify-center rounded-xl border focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white",
                                reducedMotion ? "" : "transition-colors duration-150",
                                cellState === 1
                                  ? solved
                                    ? "border-[#4ade80] bg-[#4ade80] text-black"
                                    : "border-white bg-white text-black"
                                  : cellState === 2
                                    ? "border-white/[0.12] bg-[#0a0a0a] text-zinc-500"
                                    : "border-white/[0.08] bg-black text-zinc-600 hover:border-white/[0.24]",
                              ].join(" ")}
                            >
                              {cellState === 2 ? (
                                <X className="h-4 w-4" aria-hidden="true" />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={revealHint}
                disabled={solved}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-xs font-medium text-black hover:bg-zinc-200 disabled:opacity-40"
              >
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                Reveal 1 Cell Hint
              </button>
              <button
                type="button"
                onClick={() =>
                  setGrid(createEmptyNonogramGrid(preset.height, preset.width))
                }
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/[0.1] bg-[#111111] px-5 text-xs font-medium text-zinc-300 hover:border-white/[0.25] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Grid
              </button>
            </div>
          </div>
        </ObsidianCard>

        <ObsidianCard className="lg:col-span-4">
          <div className="flex h-full flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                  WASM Verification
                </span>
                <span
                  className={[
                    "rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase",
                    solved
                      ? "border-emerald-400/30 bg-emerald-400/10 text-[#4ade80]"
                      : "border-white/[0.1] bg-[#111111] text-zinc-400",
                  ].join(" ")}
                >
                  {solved ? "SOLVED" : "IN PROGRESS"}
                </span>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                <p className="font-mono text-[10px] text-zinc-500 uppercase">
                  Field Briefing
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
                  {preset.loreHint}
                </p>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                <p className="font-mono text-[10px] text-zinc-500 uppercase">
                  Controls
                </p>
                <ul className="mt-2 space-y-1.5 font-mono text-xs text-zinc-400">
                  <li>Left Click: Empty -&gt; Filled -&gt; Crossed</li>
                  <li>Right Click: Toggle Crossed (X)</li>
                  <li>Emerald Clues: Row or Column Verified</li>
                </ul>
              </div>
            </div>

            {solved ? (
              <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4">
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-[#4ade80] uppercase">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Coordinate Unlocked
                </div>
                <p className="mt-2 font-mono text-base font-semibold tracking-wider text-white">
                  {preset.rewardCode}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500 uppercase">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Reward Locked
                </div>
                <p className="mt-1.5 font-mono text-xs text-zinc-500">
                  Satisfy all {preset.height} rows and {preset.width} columns to
                  reveal the hidden coordinate.
                </p>
              </div>
            )}
          </div>
        </ObsidianCard>
      </div>
    </div>
  );
}

interface SudokuPanelProps {
  readonly engine: EincryptorEngine | null;
  readonly reducedMotion: boolean;
}

function SudokuPanel({ engine, reducedMotion }: SudokuPanelProps) {
  const firstPreset = SUDOKU_PRESETS[0];
  const [presetId, setPresetId] = useState<string>(
    firstPreset ? firstPreset.id : "vault-sector-4x4"
  );

  const preset: SudokuPreset | undefined = useMemo(
    () => SUDOKU_PRESETS.find((item) => item.id === presetId) ?? firstPreset,
    [presetId, firstPreset]
  );

  const [grid, setGrid] = useState<number[][]>(() =>
    preset ? cloneNumberMatrix(preset.clues) : []
  );

  const [selectedCell, setSelectedCell] = useState<{
    readonly row: number;
    readonly col: number;
  } | null>(() => (preset ? findFirstEditableCell(preset.clues) : null));

  const cellRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const focusCell = useCallback((row: number, col: number) => {
    cellRefs.current.get(`${row}:${col}`)?.focus();
  }, []);

  const handleSelectPreset = (next: SudokuPreset) => {
    setPresetId(next.id);
    setGrid(cloneNumberMatrix(next.clues));
    setSelectedCell(findFirstEditableCell(next.clues));
  };

  const check: SudokuCheck | null = useMemo(() => {
    if (!engine || !preset) {
      return null;
    }
    const res = engine.verifySudoku(grid, preset.boxRows, preset.boxCols);
    return res.ok ? res.value : null;
  }, [engine, grid, preset]);

  const conflictSet = useMemo(() => {
    const set = new Set<string>();
    if (check) {
      for (const coord of check.conflicts) {
        set.add(`${coord.row}:${coord.col}`);
      }
    }
    return set;
  }, [check]);

  const extractionMap = useMemo(() => {
    const map = new Map<string, string>();
    if (preset) {
      for (const item of preset.extractionCells) {
        map.set(`${item.row}:${item.col}`, item.label);
      }
    }
    return map;
  }, [preset]);

  const setCellValue = useCallback(
    (rowIdx: number, colIdx: number, value: number) => {
      if (!preset) {
        return;
      }
      if ((preset.clues[rowIdx]?.[colIdx] ?? 0) !== 0) {
        return;
      }
      setGrid((prev) =>
        prev.map((row, r) =>
          r !== rowIdx
            ? row
            : row.map((cell, c) => (c === colIdx ? value : cell))
        )
      );
    },
    [preset]
  );

  const handleGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!preset || !selectedCell) {
      return;
    }
    const { row, col } = selectedCell;
    if (event.key === "ArrowUp") {
      event.preventDefault();
      const nextRow = (row - 1 + preset.size) % preset.size;
      setSelectedCell({ row: nextRow, col });
      focusCell(nextRow, col);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const nextRow = (row + 1) % preset.size;
      setSelectedCell({ row: nextRow, col });
      focusCell(nextRow, col);
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      const nextCol = (col - 1 + preset.size) % preset.size;
      setSelectedCell({ row, col: nextCol });
      focusCell(row, nextCol);
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      const nextCol = (col + 1) % preset.size;
      setSelectedCell({ row, col: nextCol });
      focusCell(row, nextCol);
      return;
    }
    if (
      event.key === "Backspace" ||
      event.key === "Delete" ||
      event.key === "0"
    ) {
      event.preventDefault();
      setCellValue(row, col, 0);
      return;
    }
    const parsed = Number.parseInt(event.key, 10);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= preset.size) {
      event.preventDefault();
      setCellValue(row, col, parsed);
    }
  };

  const applyHint = () => {
    if (!preset) {
      return;
    }
    let targetRow = -1;
    let targetCol = -1;
    let expectedVal = 0;

    for (let r = 0; r < preset.size && targetRow === -1; r += 1) {
      for (let c = 0; c < preset.size; c += 1) {
        const isClue = (preset.clues[r]?.[c] ?? 0) !== 0;
        const expected = preset.solution[r]?.[c] ?? 0;
        const current = grid[r]?.[c] ?? 0;
        if (!isClue && current !== expected) {
          targetRow = r;
          targetCol = c;
          expectedVal = expected;
          break;
        }
      }
    }

    if (targetRow === -1) {
      return;
    }

    setSelectedCell({ row: targetRow, col: targetCol });
    setGrid((prev) =>
      prev.map((row, rowIdx) =>
        rowIdx !== targetRow
          ? row
          : row.map((cell, colIdx) =>
              colIdx === targetCol ? expectedVal : cell
            )
      )
    );
  };

  if (!preset) {
    return null;
  }

  const solved = check?.solved ?? false;
  const extractedDigits = extractSudokuDigits(preset, grid);
  const formattedPreview = preset.formatReward(extractedDigits);
  const selectedIsLocked = selectedCell
    ? (preset.clues[selectedCell.row]?.[selectedCell.col] ?? 0) !== 0
    : true;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {SUDOKU_PRESETS.map((item) => {
          const active = item.id === preset.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectPreset(item)}
              className={[
                "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-xs font-medium",
                reducedMotion ? "" : "transition-colors",
                active
                  ? "border-white bg-white text-black"
                  : "border-white/[0.08] bg-[#0a0a0a] text-zinc-300 hover:border-white/[0.22] hover:text-white",
              ].join(" ")}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{item.title}</span>
              <span
                className={[
                  "font-mono text-[10px]",
                  active ? "text-black/70" : "text-zinc-500",
                ].join(" ")}
              >
                {item.boxRows}x{item.boxCols} BOX
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ObsidianCard className="lg:col-span-7">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase">
                  {preset.subtitle}
                </span>
                <h2 className="mt-0.5 text-lg font-semibold text-white">
                  {preset.title}
                </h2>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="rounded-full border border-white/[0.08] bg-[#111111] px-3 py-1 text-zinc-300">
                  FILLED {check?.filled_count ?? 0}/
                  {check?.total_cells ?? preset.size * preset.size}
                </span>
                <span
                  className={[
                    "rounded-full border px-3 py-1",
                    (check?.conflicts.length ?? 0) > 0
                      ? "border-rose-400/40 bg-rose-500/15 text-rose-200"
                      : "border-white/[0.08] bg-[#111111] text-zinc-400",
                  ].join(" ")}
                >
                  CONFLICTS {check?.conflicts.length ?? 0}
                </span>
              </div>
            </div>

            <div
              role="group"
              aria-label={`${preset.title} Sudoku Grid`}
              onKeyDown={handleGridKeyDown}
              className="overflow-x-auto"
            >
              <div
                className="grid w-full max-w-[360px] rounded-2xl border border-white/[0.16] bg-[#111111] p-1.5 sm:p-2.5"
                style={{
                  gridTemplateColumns: `repeat(${preset.size}, minmax(44px, 1fr))`,
                }}
              >
                {grid.map((row, rowIdx) =>
                  row.map((val, colIdx) => {
                    const key = `${rowIdx}:${colIdx}`;
                    const isClue = (preset.clues[rowIdx]?.[colIdx] ?? 0) !== 0;
                    const isConflict = conflictSet.has(key);
                    const extractTag = extractionMap.get(key);
                    const isSelected =
                      selectedCell?.row === rowIdx &&
                      selectedCell?.col === colIdx;
                    const isTabStop =
                      isSelected ||
                      (selectedCell === null && rowIdx === 0 && colIdx === 0);
                    const rightDivider =
                      (colIdx + 1) % preset.boxCols === 0 &&
                      colIdx < preset.size - 1;
                    const bottomDivider =
                      (rowIdx + 1) % preset.boxRows === 0 &&
                      rowIdx < preset.size - 1;

                    return (
                      <button
                        key={key}
                        ref={(el) => {
                          if (el) {
                            cellRefs.current.set(key, el);
                          } else {
                            cellRefs.current.delete(key);
                          }
                        }}
                        type="button"
                        tabIndex={isTabStop ? 0 : -1}
                        onFocus={() =>
                          setSelectedCell({ row: rowIdx, col: colIdx })
                        }
                        onClick={() =>
                          setSelectedCell({ row: rowIdx, col: colIdx })
                        }
                        aria-label={`Row ${rowIdx + 1} Column ${colIdx + 1}${isClue ? " locked clue" : " editable"}${extractTag ? ` extraction ${extractTag}` : ""} value ${val || "empty"}`}
                        className={[
                          "relative flex h-12 w-full min-w-11 items-center justify-center border font-mono text-lg font-semibold focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-white",
                          reducedMotion ? "" : "transition-colors",
                          rightDivider
                            ? "border-r-2 border-r-white/30"
                            : "border-r-white/[0.08]",
                          bottomDivider
                            ? "border-b-2 border-b-white/30"
                            : "border-b-white/[0.08]",
                          "border-t-white/[0.08] border-l-white/[0.08]",
                          isConflict
                            ? "bg-rose-500/20 text-rose-200"
                            : isClue
                              ? "bg-[#1a1a1a] text-white"
                              : "bg-black text-zinc-200 hover:bg-zinc-900",
                          isSelected
                            ? "z-10 ring-2 ring-inset ring-white"
                            : extractTag
                              ? solved
                                ? "ring-1 ring-inset ring-[#4ade80]/70"
                                : "ring-1 ring-inset ring-white/40"
                              : "",
                        ].join(" ")}
                      >
                        {extractTag ? (
                          <span
                            className={[
                              "pointer-events-none absolute top-0.5 left-1 font-mono text-[9px] leading-none",
                              solved ? "text-[#4ade80]" : "text-zinc-400",
                            ].join(" ")}
                          >
                            {extractTag}
                          </span>
                        ) : null}
                        <span>{val === 0 ? "" : val}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between font-mono text-[11px] text-zinc-500 uppercase">
                <span>
                  {selectedCell
                    ? `Selected R${selectedCell.row + 1}C${selectedCell.col + 1}${selectedIsLocked ? " (LOCKED CLUE)" : ""}`
                    : "Select an editable cell"}
                </span>
                <span>1-{preset.size} OR KEYBOARD</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {Array.from({ length: preset.size }, (_, idx) => {
                  const digit = idx + 1;
                  return (
                    <button
                      key={`pad-${digit}`}
                      type="button"
                      disabled={!selectedCell || selectedIsLocked}
                      onClick={() => {
                        if (selectedCell) {
                          setCellValue(selectedCell.row, selectedCell.col, digit);
                        }
                      }}
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.1] bg-[#111111] font-mono text-sm font-semibold text-white hover:border-white/[0.3] hover:bg-white hover:text-black disabled:opacity-35"
                    >
                      {digit}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={!selectedCell || selectedIsLocked}
                  onClick={() => {
                    if (selectedCell) {
                      setCellValue(selectedCell.row, selectedCell.col, 0);
                    }
                  }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#111111] px-4 font-mono text-xs text-zinc-300 hover:border-white/[0.25] hover:text-white disabled:opacity-35"
                >
                  <Delete className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={applyHint}
                disabled={solved}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-xs font-medium text-black hover:bg-zinc-200 disabled:opacity-40"
              >
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                Fill 1 Clue Hint
              </button>
              <button
                type="button"
                onClick={() => {
                  setGrid(cloneNumberMatrix(preset.clues));
                  setSelectedCell(findFirstEditableCell(preset.clues));
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/[0.1] bg-[#111111] px-5 text-xs font-medium text-zinc-300 hover:border-white/[0.25] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Board
              </button>
            </div>
          </div>
        </ObsidianCard>

        <ObsidianCard className="lg:col-span-5">
          <div className="flex h-full flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                  Coordinate Extraction
                </span>
                <span
                  className={[
                    "rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase",
                    solved
                      ? "border-emerald-400/30 bg-emerald-400/10 text-[#4ade80]"
                      : "border-white/[0.1] bg-[#111111] text-zinc-400",
                  ].join(" ")}
                >
                  {solved ? "UNLOCKED" : "LOCKED"}
                </span>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                <p className="font-mono text-[10px] text-zinc-500 uppercase">
                  Extracted Cells
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-3">
                  {preset.extractionCells.map((cell, idx) => (
                    <button
                      key={cell.label}
                      type="button"
                      onClick={() => {
                        setSelectedCell({ row: cell.row, col: cell.col });
                        focusCell(cell.row, cell.col);
                      }}
                      className={[
                        "flex min-h-14 flex-col items-center justify-center rounded-xl border font-mono",
                        solved
                          ? "border-emerald-400/30 bg-emerald-400/10 text-[#4ade80]"
                          : "border-white/[0.08] bg-black text-zinc-200 hover:border-white/[0.25]",
                      ].join(" ")}
                    >
                      <span className="text-[10px] text-zinc-500">
                        {cell.label}
                      </span>
                      <span className="mt-0.5 text-lg font-semibold">
                        {extractedDigits[idx] ?? "_"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                <p className="font-mono text-[10px] text-zinc-500 uppercase">
                  Live Readout
                </p>
                <p className="mt-1.5 font-mono text-xl font-semibold tracking-wider text-white">
                  {formattedPreview}
                </p>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                <p className="font-mono text-[10px] text-zinc-500 uppercase">
                  Constraint Briefing
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
                  {preset.loreHint}
                </p>
              </div>
            </div>

            {solved ? (
              <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4">
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-[#4ade80] uppercase">
                  <Unlock className="h-4 w-4" aria-hidden="true" />
                  Lock Verified by WASM
                </div>
                <p className="mt-2 font-mono text-base font-semibold tracking-wider text-white">
                  {preset.rewardCode}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500 uppercase">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Awaiting Full Grid
                </div>
                <p className="mt-1.5 font-mono text-xs text-zinc-500">
                  Resolve all cells with zero conflicts to verify the extracted
                  lock coordinate.
                </p>
              </div>
            )}
          </div>
        </ObsidianCard>
      </div>
    </div>
  );
}

interface TilesPanelProps {
  readonly engine: EincryptorEngine | null;
  readonly reducedMotion: boolean;
}

function TilesPanel({ engine, reducedMotion }: TilesPanelProps) {
  const firstSliding = SLIDING_PRESETS[0];
  const firstSwap = FRAGMENT_SWAP_PRESETS[0];

  const [slidingId, setSlidingId] = useState<string>(
    firstSliding ? firstSliding.id : "cipher-fragment-alpha"
  );
  const slidingPreset: SlidingPreset | undefined = useMemo(
    () => SLIDING_PRESETS.find((item) => item.id === slidingId) ?? firstSliding,
    [slidingId, firstSliding]
  );

  const [board, setBoard] = useState<SlidingBoardState>(() => ({
    tiles: slidingPreset
      ? [...slidingPreset.initialTiles]
      : createSolvedSlidingTiles(3),
    moves: 0,
  }));

  const [swapId, setSwapId] = useState<string>(
    firstSwap ? firstSwap.id : "hex-beacon-shards"
  );
  const swapPreset: FragmentSwapPreset | undefined = useMemo(
    () =>
      FRAGMENT_SWAP_PRESETS.find((item) => item.id === swapId) ?? firstSwap,
    [swapId, firstSwap]
  );
  const [swapOrder, setSwapOrder] = useState<readonly string[]>(() =>
    swapPreset ? [...swapPreset.initialIds] : []
  );
  const [selectedSwapIdx, setSelectedSwapIdx] = useState<number | null>(null);

  const handleSelectSliding = (next: SlidingPreset) => {
    setSlidingId(next.id);
    setBoard({ tiles: [...next.initialTiles], moves: 0 });
  };

  const handleSelectSwap = (next: FragmentSwapPreset) => {
    setSwapId(next.id);
    setSwapOrder([...next.initialIds]);
    setSelectedSwapIdx(null);
  };

  const slidingCheck: SlidingCheck | null = useMemo(() => {
    if (!engine || !slidingPreset) {
      return null;
    }
    const res = engine.checkSlidingPuzzle(board.tiles, slidingPreset.size);
    return res.ok ? res.value : null;
  }, [board.tiles, engine, slidingPreset]);

  const tileMetaMap = useMemo(() => {
    const map = new Map<
      number,
      { readonly glyph: string; readonly sublabel: string }
    >();
    if (slidingPreset) {
      for (const item of slidingPreset.tiles) {
        map.set(item.id, { glyph: item.glyph, sublabel: item.sublabel });
      }
    }
    return map;
  }, [slidingPreset]);

  const slideTileAtIndex = useCallback(
    (tileIdx: number) => {
      if (!slidingPreset) {
        return;
      }
      setBoard((prev) => {
        const blankIdx = prev.tiles.indexOf(0);
        if (blankIdx === -1) {
          return prev;
        }
        const neighbors = getLegalSlidingNeighbors(blankIdx, slidingPreset.size);
        if (!neighbors.includes(tileIdx)) {
          return prev;
        }
        const tileValue = prev.tiles[tileIdx];
        if (tileValue === undefined) {
          return prev;
        }
        const nextTiles = [...prev.tiles];
        nextTiles[blankIdx] = tileValue;
        nextTiles[tileIdx] = 0;
        return { tiles: nextTiles, moves: prev.moves + 1 };
      });
    },
    [slidingPreset]
  );

  const handleBoardKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!slidingPreset) {
      return;
    }
    if (
      event.key !== "ArrowUp" &&
      event.key !== "ArrowDown" &&
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight"
    ) {
      return;
    }
    event.preventDefault();

    const blankIdx = board.tiles.indexOf(0);
    if (blankIdx === -1) {
      return;
    }
    const size = slidingPreset.size;
    const row = Math.floor(blankIdx / size);
    const col = blankIdx % size;
    let sourceIdx = -1;

    if (event.key === "ArrowUp" && row < size - 1) {
      sourceIdx = blankIdx + size;
    } else if (event.key === "ArrowDown" && row > 0) {
      sourceIdx = blankIdx - size;
    } else if (event.key === "ArrowLeft" && col < size - 1) {
      sourceIdx = blankIdx + 1;
    } else if (event.key === "ArrowRight" && col > 0) {
      sourceIdx = blankIdx - 1;
    }

    if (sourceIdx !== -1) {
      slideTileAtIndex(sourceIdx);
    }
  };

  const handleSwapClick = (index: number) => {
    if (selectedSwapIdx === null) {
      setSelectedSwapIdx(index);
      return;
    }
    if (selectedSwapIdx === index) {
      setSelectedSwapIdx(null);
      return;
    }
    setSwapOrder((prev) => {
      const a = prev[selectedSwapIdx];
      const b = prev[index];
      if (a === undefined || b === undefined) {
        return prev;
      }
      const next = [...prev];
      next[selectedSwapIdx] = b;
      next[index] = a;
      return next;
    });
    setSelectedSwapIdx(null);
  };

  if (!slidingPreset || !swapPreset) {
    return null;
  }

  const slidingSolved = slidingCheck?.solved ?? false;
  const parityBadgeLabel =
    slidingCheck === null
      ? "CHECKING"
      : !slidingCheck.solvable
        ? "UNSOLVABLE"
        : slidingCheck.solved
          ? "SOLVED"
          : "SOLVABLE";
  const parityBadgeClass =
    slidingCheck === null
      ? "border-white/[0.1] bg-[#111111] text-zinc-400"
      : !slidingCheck.solvable
        ? "border-rose-400/40 bg-rose-500/15 text-rose-200"
        : slidingCheck.solved
          ? "border-emerald-400/30 bg-emerald-400/10 text-[#4ade80]"
          : "border-emerald-400/25 bg-emerald-400/10 text-[#4ade80]";

  const blankIndex = board.tiles.indexOf(0);
  const movableSet = new Set(
    blankIndex === -1
      ? []
      : getLegalSlidingNeighbors(blankIndex, slidingPreset.size)
  );

  const currentPassphrase = board.tiles
    .filter((id) => id !== 0)
    .map((id) => tileMetaMap.get(id)?.glyph ?? "")
    .join("");

  const shardLookup = new Map(
    swapPreset.shards.map((shard) => [shard.id, shard])
  );
  const swapMatchedCount = swapOrder.filter(
    (id, idx) => swapPreset.targetIds[idx] === id
  ).length;
  const swapSolved = swapMatchedCount === swapPreset.targetIds.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {SLIDING_PRESETS.map((item) => {
          const active = item.id === slidingPreset.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectSliding(item)}
              className={[
                "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-xs font-medium",
                reducedMotion ? "" : "transition-colors",
                active
                  ? "border-white bg-white text-black"
                  : "border-white/[0.08] bg-[#0a0a0a] text-zinc-300 hover:border-white/[0.22] hover:text-white",
              ].join(" ")}
            >
              <Puzzle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{item.title}</span>
              <span
                className={[
                  "font-mono text-[10px]",
                  active ? "text-black/70" : "text-zinc-500",
                ].join(" ")}
              >
                {item.size}x{item.size}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ObsidianCard className="lg:col-span-6">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase">
                  {slidingPreset.subtitle}
                </span>
                <h2 className="mt-0.5 text-lg font-semibold text-white">
                  {slidingPreset.title}
                </h2>
              </div>
              <span className="rounded-full border border-white/[0.08] bg-[#111111] px-3 py-1 font-mono text-xs text-zinc-300">
                MOVES {board.moves}
              </span>
            </div>

            <div
              role="group"
              aria-label={`${slidingPreset.title} ${slidingPreset.size}x${slidingPreset.size} sliding board. Use arrow keys or click adjacent tiles to slide.`}
              tabIndex={0}
              onKeyDown={handleBoardKeyDown}
              className="mx-auto grid max-w-xs grid-cols-3 gap-2.5 rounded-3xl border border-white/[0.08] bg-[#111111] p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {board.tiles.map((tileId, idx) => {
                if (tileId === 0) {
                  return (
                    <div
                      key={`blank-${idx}`}
                      aria-label="Empty socket"
                      className="flex h-20 items-center justify-center rounded-2xl border border-dashed border-white/[0.12] bg-black/50 font-mono text-[10px] text-zinc-600 uppercase"
                    >
                      OPEN
                    </div>
                  );
                }

                const meta = tileMetaMap.get(tileId);
                const canMove = movableSet.has(idx);
                const inPlace = tileId === idx + 1;

                return (
                  <button
                    key={`tile-${tileId}`}
                    type="button"
                    onClick={() => slideTileAtIndex(idx)}
                    disabled={!canMove}
                    aria-label={`Tile ${tileId} ${meta?.glyph ?? ""} ${canMove ? "movable" : "locked"}`}
                    className={[
                      "relative flex h-20 flex-col items-center justify-center rounded-2xl border font-mono focus-visible:outline-2 focus-visible:outline-white",
                      reducedMotion ? "" : "transition-all duration-150",
                      slidingSolved
                        ? "border-emerald-400/40 bg-emerald-400/15 text-[#4ade80]"
                        : canMove
                          ? "cursor-pointer border-white/[0.22] bg-black text-white hover:border-white hover:bg-zinc-900"
                          : inPlace
                            ? "border-white/[0.14] bg-[#0a0a0a] text-zinc-200"
                            : "border-white/[0.08] bg-[#0a0a0a] text-zinc-400",
                    ].join(" ")}
                  >
                    <span className="absolute top-1.5 left-2 text-[10px] text-zinc-500">
                      {tileId}
                    </span>
                    <span className="text-2xl font-semibold leading-none">
                      {meta?.glyph ?? String(tileId)}
                    </span>
                    <span className="mt-1 text-[10px] text-zinc-500">
                      {meta?.sublabel ?? ""}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setBoard({
                    tiles: shuffleSlidingViaLegalMoves(slidingPreset.size, 24),
                    moves: 0,
                  })
                }
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-xs font-medium text-black hover:bg-zinc-200"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                Legal Shuffle
              </button>
              <button
                type="button"
                onClick={() =>
                  setBoard({
                    tiles: [...slidingPreset.initialTiles],
                    moves: 0,
                  })
                }
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/[0.1] bg-[#111111] px-4 text-xs font-medium text-zinc-300 hover:border-white/[0.25] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
              <button
                type="button"
                onClick={() =>
                  setBoard((prev) => ({
                    tiles: createSolvedSlidingTiles(slidingPreset.size),
                    moves: prev.moves,
                  }))
                }
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/[0.1] bg-[#111111] px-4 text-xs font-medium text-zinc-300 hover:border-white/[0.25] hover:text-white"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Solve
              </button>
            </div>
          </div>
        </ObsidianCard>

        <ObsidianCard className="lg:col-span-6">
          <div className="flex h-full flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                  WASM Parity Inspector
                </span>
                <span
                  className={[
                    "rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase",
                    parityBadgeClass,
                  ].join(" ")}
                >
                  {parityBadgeLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 font-mono">
                <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                  <p className="text-[10px] text-zinc-500 uppercase">
                    Inversions
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-white">
                    {slidingCheck?.inversions ?? 0}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                  <p className="text-[10px] text-zinc-500 uppercase">
                    Blank Row From Bottom
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-white">
                    {slidingCheck?.blank_row_from_bottom ?? 1}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                <p className="font-mono text-[10px] text-zinc-500 uppercase">
                  Live Tile Readout
                </p>
                <p className="mt-1.5 font-mono text-xl tracking-[0.22em] text-white">
                  {currentPassphrase}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                  {slidingPreset.loreHint}
                </p>
              </div>
            </div>

            {slidingSolved ? (
              <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4">
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-[#4ade80] uppercase">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Passphrase Reconstructed ({slidingPreset.passphrase})
                </div>
                <p className="mt-2 font-mono text-base font-semibold tracking-wider text-white">
                  {slidingPreset.rewardCode}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4 font-mono text-xs text-zinc-500">
                Focus the {slidingPreset.size}x{slidingPreset.size} board to use
                arrow keys, or tap any highlighted tile adjacent to OPEN.
              </div>
            )}
          </div>
        </ObsidianCard>
      </div>

      <ObsidianCard>
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase">
                Fragment Swap Mode
              </span>
              <h3 className="mt-0.5 text-base font-semibold text-white">
                {swapPreset.title}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {FRAGMENT_SWAP_PRESETS.map((item) => {
                const active = item.id === swapPreset.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSwap(item)}
                    className={[
                      "min-h-11 rounded-full border px-4 text-xs font-medium",
                      active
                        ? "border-white bg-white text-black"
                        : "border-white/[0.08] bg-[#111111] text-zinc-300 hover:border-white/[0.22]",
                    ].join(" ")}
                  >
                    {item.title}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
            {swapOrder.map((shardId, idx) => {
              const shard = shardLookup.get(shardId);
              const isSelected = selectedSwapIdx === idx;
              const aligned = swapPreset.targetIds[idx] === shardId;
              const targetShardId = swapPreset.targetIds[idx];
              const targetShard = targetShardId
                ? shardLookup.get(targetShardId)
                : undefined;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSwapClick(idx)}
                  aria-pressed={isSelected}
                  aria-label={`Slot ${idx + 1}, target ${targetShard?.slotHint ?? "unknown"}, current glyph ${shard?.glyph ?? shardId}, ${aligned ? "aligned" : "misaligned"}${isSelected ? ", selected for swap" : ""}`}
                  className={[
                    "flex min-h-20 flex-col items-center justify-center rounded-2xl border p-2 font-mono focus-visible:outline-2 focus-visible:outline-white",
                    reducedMotion ? "" : "transition-all",
                    isSelected
                      ? "border-white bg-white text-black"
                      : aligned
                        ? "border-emerald-400/35 bg-emerald-400/10 text-[#4ade80]"
                        : "border-white/[0.08] bg-[#111111] text-zinc-200 hover:border-white/[0.25]",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "text-[10px]",
                      isSelected ? "text-black/60" : "text-zinc-500",
                    ].join(" ")}
                  >
                    SLOT {idx + 1} ({targetShard?.slotHint ?? "?"})
                  </span>
                  <span className="mt-1 text-xl font-semibold">
                    {shard?.glyph ?? shardId}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-mono text-xs text-zinc-400">
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {selectedSwapIdx !== null
                  ? `Slot ${selectedSwapIdx + 1} armed — tap another shard to swap`
                  : `Tap two shards to swap (${swapMatchedCount}/${swapPreset.targetIds.length} aligned)`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {swapSolved ? (
                <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-1.5 font-mono text-xs font-semibold text-[#4ade80]">
                  {swapPreset.rewardCode}
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setSwapOrder([...swapPreset.initialIds]);
                  setSelectedSwapIdx(null);
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#111111] px-4 text-xs text-zinc-300 hover:border-white/[0.25] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Shards
              </button>
            </div>
          </div>
        </div>
      </ObsidianCard>
    </div>
  );
}

interface StateMachinePanelProps {
  readonly engine: EincryptorEngine | null;
  readonly reducedMotion: boolean;
}

function StateMachinePanel({ engine, reducedMotion }: StateMachinePanelProps) {
  const firstFsm = STATE_MACHINE_PRESETS[0];
  const firstSeq = SEQUENCE_LOCK_PRESETS[0];

  const [fsmId, setFsmId] = useState<string>(
    firstFsm ? firstFsm.id : "substation-relay-gate"
  );
  const fsmPreset: StateMachinePreset | undefined = useMemo(
    () => STATE_MACHINE_PRESETS.find((item) => item.id === fsmId) ?? firstFsm,
    [fsmId, firstFsm]
  );
  const [tape, setTape] = useState<readonly string[]>([]);

  const [seqId, setSeqId] = useState<string>(
    firstSeq ? firstSeq.id : "fibonacci-mod10-vault"
  );
  const seqPreset: SequenceLockPreset | undefined = useMemo(
    () => SEQUENCE_LOCK_PRESETS.find((item) => item.id === seqId) ?? firstSeq,
    [seqId, firstSeq]
  );
  const [dialDigits, setDialDigits] = useState<readonly number[]>(() =>
    Array.from({ length: firstSeq?.targetDigits.length ?? 4 }, () => 0)
  );

  const handleSelectFsm = (next: StateMachinePreset) => {
    setFsmId(next.id);
    setTape([]);
  };

  const handleSelectSeq = (next: SequenceLockPreset) => {
    setSeqId(next.id);
    setDialDigits(Array.from({ length: next.targetDigits.length }, () => 0));
  };

  const fsmResult: StateMachineResult | null = useMemo(() => {
    if (!engine || !fsmPreset) {
      return null;
    }
    const res = engine.evaluateStateMachine(
      fsmPreset.transitions,
      fsmPreset.start,
      fsmPreset.accept,
      tape
    );
    return res.ok ? res.value : null;
  }, [engine, fsmPreset, tape]);

  const seqCheck = useMemo(
    () => (seqPreset ? verifySequenceLock(seqPreset, dialDigits) : null),
    [dialDigits, seqPreset]
  );

  const { directedEdges, selfLoops } = useMemo(() => {
    if (!fsmPreset) {
      return {
        directedEdges: [] as {
          readonly from: string;
          readonly to: string;
          readonly symbols: string[];
        }[],
        selfLoops: new Map<string, string[]>(),
      };
    }
    const edgeMap = new Map<
      string,
      { readonly from: string; readonly to: string; readonly symbols: string[] }
    >();
    const loopMap = new Map<string, string[]>();

    for (const edge of fsmPreset.transitions) {
      if (edge.from === edge.to) {
        const list = loopMap.get(edge.from);
        if (list) {
          list.push(edge.symbol);
        } else {
          loopMap.set(edge.from, [edge.symbol]);
        }
        continue;
      }
      const key = `${edge.from}->${edge.to}`;
      const existing = edgeMap.get(key);
      if (existing) {
        existing.symbols.push(edge.symbol);
      } else {
        edgeMap.set(key, {
          from: edge.from,
          to: edge.to,
          symbols: [edge.symbol],
        });
      }
    }
    return {
      directedEdges: Array.from(edgeMap.values()),
      selfLoops: loopMap,
    };
  }, [fsmPreset]);

  const adjustDial = (index: number, delta: number) => {
    setDialDigits((prev) =>
      prev.map((digit, idx) =>
        idx === index ? (digit + delta + 10) % 10 : digit
      )
    );
  };

  if (!fsmPreset || !seqPreset) {
    return null;
  }

  const yOffset = 22;
  const statePositions = new Map(
    fsmPreset.states.map((s) => [s.id, { ...s, y: s.y + yOffset }])
  );
  const visitedSet = new Set(fsmResult?.trace ?? [fsmPreset.start]);
  const currentState = fsmResult?.final_state ?? fsmPreset.start;
  const accepted = fsmResult?.accepted ?? false;
  const halted = fsmResult !== null && fsmResult.halted_at !== null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {STATE_MACHINE_PRESETS.map((item) => {
          const active = item.id === fsmPreset.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectFsm(item)}
              className={[
                "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-xs font-medium",
                reducedMotion ? "" : "transition-colors",
                active
                  ? "border-white bg-white text-black"
                  : "border-white/[0.08] bg-[#0a0a0a] text-zinc-300 hover:border-white/[0.22] hover:text-white",
              ].join(" ")}
            >
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{item.title}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ObsidianCard className="lg:col-span-8">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase">
                  {fsmPreset.subtitle}
                </span>
                <h2 className="mt-0.5 text-lg font-semibold text-white">
                  {fsmPreset.title}
                </h2>
              </div>
              <span
                className={[
                  "rounded-full border px-3 py-1 font-mono text-[11px] font-semibold uppercase",
                  accepted
                    ? "border-emerald-400/30 bg-emerald-400/10 text-[#4ade80]"
                    : halted
                      ? "border-rose-400/40 bg-rose-500/15 text-rose-200"
                      : "border-white/[0.1] bg-[#111111] text-zinc-300",
                ].join(" ")}
              >
                {accepted
                  ? "ACCEPTED"
                  : halted
                    ? `HALTED AT STEP ${(fsmResult.halted_at ?? 0) + 1}`
                    : `STATE ${currentState}`}
              </span>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#111111] p-3">
              <svg
                viewBox="0 0 580 264"
                className="h-60 w-full min-w-[480px]"
                role="img"
                aria-label={`${fsmPreset.title} state transition diagram`}
              >
                <defs>
                  <marker
                    id="fsm-arrow"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#71717a" />
                  </marker>
                </defs>

                {directedEdges.map((edge) => {
                  const fromNode = statePositions.get(edge.from);
                  const toNode = statePositions.get(edge.to);
                  if (!fromNode || !toNode) {
                    return null;
                  }
                  const dx = toNode.x - fromNode.x;
                  const dy = toNode.y - fromNode.y;
                  const dist = Math.hypot(dx, dy) || 1;
                  const r = 28;
                  const forward = fromNode.x < toNode.x;

                  let curveOffset = forward ? -20 : 28;
                  if (edge.from === "S2" && edge.to === "S0") {
                    curveOffset = -62;
                  } else if (edge.from === "S3" && edge.to === "S0") {
                    curveOffset = 82;
                  } else if (edge.from === "S3" && edge.to === "S1") {
                    curveOffset = 52;
                  }

                  const ctrlX = (fromNode.x + toNode.x) / 2;
                  const ctrlY = (fromNode.y + toNode.y) / 2 + curveOffset;
                  const startX = fromNode.x + (dx / dist) * r;
                  const startY = fromNode.y + (dy / dist) * r;
                  const endX = toNode.x - (dx / dist) * r;
                  const endY = toNode.y - (dy / dist) * r;
                  const labelX = 0.25 * startX + 0.5 * ctrlX + 0.25 * endX;
                  const labelY =
                    0.25 * startY +
                    0.5 * ctrlY +
                    0.25 * endY +
                    (curveOffset < 0 ? -7 : 13);

                  return (
                    <g key={`${edge.from}->${edge.to}`}>
                      <path
                        d={`M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`}
                        fill="none"
                        stroke="rgba(255,255,255,0.22)"
                        strokeWidth="1.5"
                        markerEnd="url(#fsm-arrow)"
                      />
                      <text
                        x={labelX}
                        y={labelY}
                        textAnchor="middle"
                        fill="#a1a1aa"
                        fontSize="11"
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        {edge.symbols.join(",")}
                      </text>
                    </g>
                  );
                })}

                {fsmPreset.states.map((rawNode) => {
                  const node = statePositions.get(rawNode.id);
                  if (!node) {
                    return null;
                  }
                  const loopSymbols = selfLoops.get(node.id);
                  const isCurrent = node.id === currentState;
                  const isVisited = visitedSet.has(node.id);
                  const isAccept = node.id === fsmPreset.accept;
                  const strokeColor = isCurrent
                    ? accepted
                      ? "#4ade80"
                      : halted
                        ? "#fb7185"
                        : "#ffffff"
                    : isVisited
                      ? "rgba(255,255,255,0.45)"
                      : "rgba(255,255,255,0.16)";
                  const fillColor = isCurrent
                    ? accepted
                      ? "rgba(74,222,128,0.18)"
                      : halted
                        ? "rgba(251,113,133,0.16)"
                        : "#ffffff"
                    : "#0a0a0a";
                  const textColor =
                    isCurrent && !accepted && !halted ? "#000000" : "#ffffff";

                  return (
                    <g key={node.id}>
                      {loopSymbols && loopSymbols.length > 0 ? (
                        <g>
                          <path
                            d={`M ${node.x - 10} ${node.y - 24} C ${node.x - 24} ${node.y - 58}, ${node.x + 24} ${node.y - 58}, ${node.x + 11} ${node.y - 25}`}
                            fill="none"
                            stroke="rgba(255,255,255,0.24)"
                            strokeWidth="1.5"
                            markerEnd="url(#fsm-arrow)"
                          />
                          <text
                            x={node.x}
                            y={node.y - 54}
                            textAnchor="middle"
                            fill="#a1a1aa"
                            fontSize="10"
                            fontFamily="ui-monospace, SFMono-Regular, monospace"
                          >
                            {loopSymbols.join(",")}
                          </text>
                        </g>
                      ) : null}
                      {isAccept ? (
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={31}
                          fill="none"
                          stroke={
                            accepted ? "#4ade80" : "rgba(255,255,255,0.28)"
                          }
                          strokeWidth="1.5"
                          strokeDasharray="3 3"
                        />
                      ) : null}
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={25}
                        fill={fillColor}
                        stroke={strokeColor}
                        strokeWidth={isCurrent ? 2.5 : 1.5}
                      />
                      <text
                        x={node.x}
                        y={node.y + 4}
                        textAnchor="middle"
                        fill={textColor}
                        fontSize="13"
                        fontWeight="600"
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        {node.id}
                      </text>
                      <text
                        x={node.x}
                        y={node.y + 42}
                        textAnchor="middle"
                        fill="#71717a"
                        fontSize="9"
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        {node.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {fsmPreset.symbols.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    disabled={tape.length >= 64 || halted}
                    onClick={() => setTape((prev) => [...prev, sym])}
                    className="inline-flex min-h-11 min-w-14 items-center justify-center rounded-full bg-white px-5 font-mono text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-40"
                  >
                    Signal {sym}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={tape.length === 0}
                  onClick={() => setTape((prev) => prev.slice(0, -1))}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#111111] px-4 text-xs text-zinc-300 hover:border-white/[0.25] hover:text-white disabled:opacity-40"
                >
                  <Delete className="h-3.5 w-3.5" aria-hidden="true" />
                  Backspace
                </button>
                <button
                  type="button"
                  disabled={tape.length === 0}
                  onClick={() => setTape([])}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#111111] px-4 text-xs text-zinc-300 hover:border-white/[0.25] hover:text-white disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset Tape
                </button>
              </div>

              {halted ? (
                <p className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2 font-mono text-xs text-rose-200">
                  Machine halted on an undefined transition from {currentState}.
                  Press Backspace or Reset Tape to continue.
                </p>
              ) : null}

              <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                <p className="font-mono text-[10px] text-zinc-500 uppercase">
                  Input Signal Tape ({tape.length}/64)
                </p>
                <div className="mt-2 flex min-h-9 flex-wrap items-center gap-1.5">
                  {tape.length === 0 ? (
                    <span className="font-mono text-xs text-zinc-600">
                      Press Signal A, B, or C to drive transitions from{" "}
                      {fsmPreset.start}...
                    </span>
                  ) : (
                    tape.map((sym, idx) => {
                      const isHaltSymbol = fsmResult?.halted_at === idx;
                      return (
                        <span
                          key={`tape-${idx}`}
                          className={[
                            "inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 font-mono text-xs font-semibold",
                            isHaltSymbol
                              ? "border-rose-400/50 bg-rose-500/20 text-rose-200"
                              : accepted
                                ? "border-emerald-400/30 bg-emerald-400/10 text-[#4ade80]"
                                : "border-white/[0.12] bg-black text-white",
                          ].join(" ")}
                        >
                          {sym}
                        </span>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </ObsidianCard>

        <ObsidianCard className="lg:col-span-4">
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                <p className="font-mono text-[10px] text-zinc-500 uppercase">
                  WASM Trace Path
                </p>
                <p className="mt-2 font-mono text-xs leading-relaxed break-words text-zinc-200">
                  {(fsmResult?.trace ?? [fsmPreset.start]).join(" -> ")}
                </p>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                <p className="font-mono text-[10px] text-zinc-500 uppercase">
                  Transition Table
                </p>
                <div className="mt-2 grid grid-cols-1 gap-1 font-mono text-[11px] text-zinc-400">
                  {fsmPreset.states.map((st) => {
                    const edges = fsmPreset.transitions
                      .filter((t) => t.from === st.id)
                      .map((t) => `${t.symbol}:${t.to}`)
                      .join("  ");
                    return (
                      <div
                        key={`tbl-${st.id}`}
                        className="flex items-center justify-between rounded-lg bg-black/50 px-2.5 py-1"
                      >
                        <span className="font-semibold text-zinc-200">
                          {st.id}
                        </span>
                        <span>{edges || "NONE"}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <p className="text-xs leading-relaxed text-zinc-400">
                {fsmPreset.loreHint}
              </p>
            </div>

            {accepted ? (
              <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4">
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-[#4ade80] uppercase">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Gate Accepted ({fsmPreset.accept})
                </div>
                <p className="mt-2 font-mono text-base font-semibold tracking-wider text-white">
                  {fsmPreset.rewardCode}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4 font-mono text-xs text-zinc-500">
                Reach accept node {fsmPreset.accept} without halting to unlock
                the relay clue.
              </div>
            )}
          </div>
        </ObsidianCard>
      </div>

      <ObsidianCard>
        <div className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase">
                Sequence Coordinate Lock
              </span>
              <h3 className="mt-0.5 text-base font-semibold text-white">
                {seqPreset.title}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {SEQUENCE_LOCK_PRESETS.map((item) => {
                const active = item.id === seqPreset.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSeq(item)}
                    className={[
                      "min-h-11 rounded-full border px-4 text-xs font-medium",
                      active
                        ? "border-white bg-white text-black"
                        : "border-white/[0.08] bg-[#111111] text-zinc-300 hover:border-white/[0.22]",
                    ].join(" ")}
                  >
                    {item.title}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#111111] p-4 lg:col-span-5">
              <p className="font-mono text-[10px] text-zinc-500 uppercase">
                Observed Sequence
              </p>
              <div className="flex flex-wrap items-center gap-2 font-mono">
                {seqPreset.observedSequence.map((num, idx) => (
                  <span
                    key={`obs-${idx}`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-black text-sm font-semibold text-white"
                  >
                    {num}
                  </span>
                ))}
                <span className="px-1 text-zinc-500">-&gt;</span>
                <span className="rounded-xl border border-dashed border-white/[0.2] px-3 py-2 text-xs text-zinc-400">
                  ? ? ? ?
                </span>
              </div>
              <p className="text-xs leading-relaxed text-zinc-400">
                {seqPreset.ruleHint}
              </p>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#111111] p-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                {dialDigits.map((digit, idx) => {
                  const matched = seqCheck?.digitMatches[idx] ?? false;
                  return (
                    <div
                      key={`dial-${idx}`}
                      className="flex flex-col items-center gap-1.5"
                    >
                      <button
                        type="button"
                        aria-label={`Increase tumbler ${idx + 1}`}
                        onClick={() => adjustDial(idx, 1)}
                        className="flex h-11 w-14 items-center justify-center rounded-xl border border-white/[0.1] bg-black text-zinc-300 hover:border-white/[0.3] hover:text-white"
                      >
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <div
                        className={[
                          "flex h-14 w-14 items-center justify-center rounded-2xl border font-mono text-2xl font-semibold",
                          seqCheck?.solved
                            ? "border-emerald-400/40 bg-emerald-400/15 text-[#4ade80]"
                            : matched
                              ? "border-white/30 bg-black text-white"
                              : "border-white/[0.1] bg-black text-zinc-200",
                        ].join(" ")}
                      >
                        {digit}
                      </div>
                      <button
                        type="button"
                        aria-label={`Decrease tumbler ${idx + 1}`}
                        onClick={() => adjustDial(idx, -1)}
                        className="flex h-11 w-14 items-center justify-center rounded-xl border border-white/[0.1] bg-black text-zinc-300 hover:border-white/[0.3] hover:text-white"
                      >
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                {seqCheck?.solved ? (
                  <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 font-mono text-xs font-semibold text-[#4ade80]">
                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                    {seqPreset.rewardCode}
                  </div>
                ) : (
                  <span className="font-mono text-xs text-zinc-500">
                    TUMBLERS LOCKED: {seqCheck?.matchedCount ?? 0}/
                    {seqPreset.targetDigits.length}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setDialDigits(
                      Array.from(
                        { length: seqPreset.targetDigits.length },
                        () => 0
                      )
                    )
                  }
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.1] bg-black px-4 text-xs text-zinc-300 hover:border-white/[0.25] hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset Dials
                </button>
              </div>
            </div>
          </div>
        </div>
      </ObsidianCard>
    </div>
  );
}

export function LogicLabView({
  engineState,
  guidedMode,
}: LogicLabViewProps) {
  const prefersReduced = useReducedMotion() ?? false;
  const [mode, setMode] = useState<LogicLabMode>(guidedMode ?? "nonogram");

  useEffect(() => {
    if (guidedMode) {
      setMode(guidedMode);
    }
  }, [guidedMode]);

  const engine = engineState.status === "ready" ? engineState.engine : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-[11px] tracking-[0.16em] text-zinc-500 uppercase">
            Deterministic Logic Grids &amp; State Gates
          </span>
          <h1 className="mt-1 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-3xl font-semibold tracking-[-0.04em] text-transparent">
            Logic Lab
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Logic Lab Modes"
          className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-white/[0.08] bg-[#0a0a0a] p-1 sm:rounded-full"
        >
          {MODE_TABS.map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                id={`logic-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`logic-panel-${tab.id}`}
                onClick={() => setMode(tab.id)}
                className={[
                  "min-h-11 rounded-full px-4 text-xs font-medium",
                  prefersReduced ? "" : "transition-colors",
                  active
                    ? "bg-white text-black"
                    : "text-zinc-400 hover:text-white",
                ].join(" ")}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {engineState.status === "error" ? (
        <ObsidianCard>
          <p className="font-mono text-xs text-rose-300">
            WASM Core unavailable: {engineState.message}
          </p>
        </ObsidianCard>
      ) : null}

      <div
        role="tabpanel"
        id={`logic-panel-${mode}`}
        aria-labelledby={`logic-tab-${mode}`}
      >
        {mode === "nonogram" ? (
          <NonogramPanel engine={engine} reducedMotion={prefersReduced} />
        ) : null}
        {mode === "sudoku" ? (
          <SudokuPanel engine={engine} reducedMotion={prefersReduced} />
        ) : null}
        {mode === "tiles" ? (
          <TilesPanel engine={engine} reducedMotion={prefersReduced} />
        ) : null}
        {mode === "state-machine" ? (
          <StateMachinePanel engine={engine} reducedMotion={prefersReduced} />
        ) : null}
      </div>
    </div>
  );
}
