import { describe, expect, it } from "vitest";
import {
  FRAGMENT_SWAP_PRESETS,
  NONOGRAM_PRESETS,
  SEQUENCE_LOCK_PRESETS,
  SLIDING_PRESETS,
  STATE_MACHINE_PRESETS,
  SUDOKU_PRESETS,
  extractSudokuDigits,
  shuffleSlidingViaLegalMoves,
  verifySequenceLock,
} from "@/data/logic-puzzles";
import { getServerEngine } from "@/lib/wasm-server";

function countSudokuSolutions(
  clues: readonly (readonly number[])[],
  boxRows: number,
  boxCols: number,
  limit = 2
): number {
  const size = boxRows * boxCols;
  const board = clues.map((row) => [...row]);
  let count = 0;

  function canPlace(row: number, col: number, val: number): boolean {
    for (let i = 0; i < size; i += 1) {
      if (board[row]?.[i] === val || board[i]?.[col] === val) {
        return false;
      }
    }
    const startRow = Math.floor(row / boxRows) * boxRows;
    const startCol = Math.floor(col / boxCols) * boxCols;
    for (let r = startRow; r < startRow + boxRows; r += 1) {
      for (let c = startCol; c < startCol + boxCols; c += 1) {
        if (board[r]?.[c] === val) {
          return false;
        }
      }
    }
    return true;
  }

  function backtrack(): void {
    if (count >= limit) {
      return;
    }
    let nextRow = -1;
    let nextCol = -1;
    for (let r = 0; r < size && nextRow === -1; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (board[r]?.[c] === 0) {
          nextRow = r;
          nextCol = c;
          break;
        }
      }
    }
    if (nextRow === -1) {
      count += 1;
      return;
    }
    const targetRow = board[nextRow];
    if (!targetRow) {
      return;
    }
    for (let val = 1; val <= size; val += 1) {
      if (canPlace(nextRow, nextCol, val)) {
        targetRow[nextCol] = val;
        backtrack();
        targetRow[nextCol] = 0;
        if (count >= limit) {
          return;
        }
      }
    }
  }

  backtrack();
  return count;
}

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe("Logic Lab curated presets verified against Rust/WASM engine", () => {
  const engine = getServerEngine();

  it("verifies every Nonogram preset solution and rejects empty grids", () => {
    expect(NONOGRAM_PRESETS.length).toBe(3);

    for (const preset of NONOGRAM_PRESETS) {
      expect(preset.solution.length).toBe(preset.height);
      expect(preset.rowClues.length).toBe(preset.height);
      expect(preset.colClues.length).toBe(preset.width);

      const solvedResult = engine.verifyNonogram(
        preset.solution,
        preset.rowClues,
        preset.colClues
      );
      expect(solvedResult.ok).toBe(true);
      if (solvedResult.ok) {
        expect(solvedResult.value.solved).toBe(true);
        expect(solvedResult.value.row_matches.every(Boolean)).toBe(true);
        expect(solvedResult.value.col_matches.every(Boolean)).toBe(true);
      }

      const emptyGrid = Array.from({ length: preset.height }, () =>
        Array.from({ length: preset.width }, () => 0)
      );
      const emptyResult = engine.verifyNonogram(
        emptyGrid,
        preset.rowClues,
        preset.colClues
      );
      expect(emptyResult.ok).toBe(true);
      if (emptyResult.ok) {
        expect(emptyResult.value.solved).toBe(false);
      }
    }
  });

  it("verifies every Sudoku preset solution, clue alignment, uniqueness, and extraction", () => {
    expect(SUDOKU_PRESETS.length).toBe(2);

    for (const preset of SUDOKU_PRESETS) {
      const solvedCheck = engine.verifySudoku(
        preset.solution,
        preset.boxRows,
        preset.boxCols
      );
      expect(solvedCheck.ok).toBe(true);
      if (solvedCheck.ok) {
        expect(solvedCheck.value.solved).toBe(true);
        expect(solvedCheck.value.conflicts).toEqual([]);
        expect(solvedCheck.value.filled_count).toBe(preset.size * preset.size);
      }

      const initialCheck = engine.verifySudoku(
        preset.clues,
        preset.boxRows,
        preset.boxCols
      );
      expect(initialCheck.ok).toBe(true);
      if (initialCheck.ok) {
        expect(initialCheck.value.solved).toBe(false);
        expect(initialCheck.value.conflicts).toEqual([]);
      }

      for (let r = 0; r < preset.size; r += 1) {
        for (let c = 0; c < preset.size; c += 1) {
          const clueVal = preset.clues[r]?.[c] ?? 0;
          if (clueVal !== 0) {
            expect(clueVal).toBe(preset.solution[r]?.[c]);
          }
        }
      }

      for (const cell of preset.extractionCells) {
        expect(preset.clues[cell.row]?.[cell.col]).toBe(0);
      }

      expect(
        countSudokuSolutions(preset.clues, preset.boxRows, preset.boxCols, 2)
      ).toBe(1);

      const digits = extractSudokuDigits(preset, preset.solution);
      expect(digits.every((d) => d !== "_")).toBe(true);
      expect(preset.rewardCode).toContain(preset.formatReward(digits));
    }
  });

  it("verifies every Sliding preset parity, legal shuffles, and Fragment Swap presets", () => {
    expect(SLIDING_PRESETS.length).toBe(2);

    for (const preset of SLIDING_PRESETS) {
      const initCheck = engine.checkSlidingPuzzle(
        preset.initialTiles,
        preset.size
      );
      expect(initCheck.ok).toBe(true);
      if (initCheck.ok) {
        expect(initCheck.value.solvable).toBe(true);
        expect(initCheck.value.solved).toBe(false);
      }

      const solvedBoard = [1, 2, 3, 4, 5, 6, 7, 8, 0];
      const solvedCheck = engine.checkSlidingPuzzle(solvedBoard, preset.size);
      expect(solvedCheck.ok).toBe(true);
      if (solvedCheck.ok) {
        expect(solvedCheck.value.solvable).toBe(true);
        expect(solvedCheck.value.solved).toBe(true);
        expect(solvedCheck.value.inversions).toBe(0);
      }

      for (let seed = 1; seed <= 5; seed += 1) {
        const shuffled = shuffleSlidingViaLegalMoves(
          preset.size,
          24,
          createSeededRng(seed * 97)
        );
        const shuffleCheck = engine.checkSlidingPuzzle(shuffled, preset.size);
        expect(shuffleCheck.ok).toBe(true);
        if (shuffleCheck.ok) {
          expect(shuffleCheck.value.solvable).toBe(true);
          expect(shuffleCheck.value.solved).toBe(false);
        }
      }
    }

    expect(FRAGMENT_SWAP_PRESETS.length).toBe(2);
    for (const swapPreset of FRAGMENT_SWAP_PRESETS) {
      expect(swapPreset.initialIds).not.toEqual(swapPreset.targetIds);
      expect([...swapPreset.initialIds].sort()).toEqual(
        [...swapPreset.targetIds].sort()
      );
    }
  });

  it("verifies every State Machine preset accepts winning inputs and rejects failing inputs", () => {
    expect(STATE_MACHINE_PRESETS.length).toBe(2);

    for (const preset of STATE_MACHINE_PRESETS) {
      const winRes = engine.evaluateStateMachine(
        preset.transitions,
        preset.start,
        preset.accept,
        preset.winningSequence
      );
      expect(winRes.ok).toBe(true);
      if (winRes.ok) {
        expect(winRes.value.accepted).toBe(true);
        expect(winRes.value.final_state).toBe(preset.accept);
        expect(winRes.value.halted_at).toBeNull();
        expect(winRes.value.trace[0]).toBe(preset.start);
        expect(winRes.value.trace[winRes.value.trace.length - 1]).toBe(
          preset.accept
        );
      }

      const failRes = engine.evaluateStateMachine(
        preset.transitions,
        preset.start,
        preset.accept,
        preset.failingSequence
      );
      expect(failRes.ok).toBe(true);
      if (failRes.ok) {
        expect(failRes.value.accepted).toBe(false);
      }
    }
  });

  it("verifies every Sequence Lock preset deterministically", () => {
    expect(SEQUENCE_LOCK_PRESETS.length).toBe(2);

    for (const preset of SEQUENCE_LOCK_PRESETS) {
      const exact = verifySequenceLock(preset, preset.targetDigits);
      expect(exact.solved).toBe(true);
      expect(exact.matchedCount).toBe(preset.targetDigits.length);
      expect(exact.digitMatches.every(Boolean)).toBe(true);

      const wrongDigits = preset.targetDigits.map((digit) => (digit + 1) % 10);
      const wrong = verifySequenceLock(preset, wrongDigits);
      expect(wrong.solved).toBe(false);
      expect(wrong.matchedCount).toBe(0);
    }
  });
});
