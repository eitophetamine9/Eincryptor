import * as wasm from "@/wasm/eincryptor_core";
import {
  CipherIdSchema,
  SolvabilityResultSchema,
  type CipherId,
  type SolvabilityResult,
  type WasmResult,
} from "@/types/cipher";
import {
  DtmfToneSchema,
  MetadataReportSchema,
  NonogramCheckSchema,
  SlidingCheckSchema,
  StateMachineResultSchema,
  SudokuCheckSchema,
  type DtmfTone,
  type MetadataReport,
  type NonogramCheck,
  type SlidingCheck,
  type StateMachineResult,
  type StateTransition,
  type SudokuCheck,
} from "@/types/forensics";

export interface EincryptorEngine {
  caesarEncode(input: string, shift: number): WasmResult<string>;
  caesarDecode(input: string, shift: number): WasmResult<string>;
  atbashTransform(input: string): string;
  base64Encode(input: string): string;
  base64Decode(input: string): WasmResult<string>;
  a1z26Encode(input: string): string;
  a1z26Decode(input: string): WasmResult<string>;
  morseEncode(input: string): string;
  morseDecode(input: string): WasmResult<string>;
  brailleLookup(bits: number): string;
  runicEncode(input: string): string;
  runicDecode(input: string): WasmResult<string>;
  vigenereEncode(input: string, key: string): WasmResult<string>;
  vigenereDecode(input: string, key: string): WasmResult<string>;
  hexEncode(input: string): string;
  hexDecode(input: string): WasmResult<string>;
  binaryEncode(input: string): string;
  binaryDecode(input: string): WasmResult<string>;
  railFenceEncode(input: string, rails: number): WasmResult<string>;
  railFenceDecode(input: string, rails: number): WasmResult<string>;
  rot47Transform(input: string): string;
  verifyPuzzleSolvability(
    prompt: string,
    cipher: CipherId,
    answer: string
  ): WasmResult<SolvabilityResult>;
  zeroWidthEncode(cover: string, secret: string): WasmResult<string>;
  zeroWidthDecode(text: string): WasmResult<string>;
  inspectFileMetadata(bytes: Uint8Array): WasmResult<MetadataReport>;
  dtmfFrequencies(symbol: string): WasmResult<DtmfTone>;
  dtmfDecodePairs(pairsCsv: string): WasmResult<string>;
  verifyNonogram(
    grid: readonly (readonly number[])[],
    rowClues: readonly (readonly number[])[],
    colClues: readonly (readonly number[])[]
  ): WasmResult<NonogramCheck>;
  verifySudoku(
    grid: readonly (readonly number[])[],
    boxRows: number,
    boxCols: number
  ): WasmResult<SudokuCheck>;
  checkSlidingPuzzle(
    tiles: readonly number[],
    size: number
  ): WasmResult<SlidingCheck>;
  evaluateStateMachine(
    transitions: readonly StateTransition[],
    start: string,
    accept: string,
    inputs: readonly string[]
  ): WasmResult<StateMachineResult>;
}

const UNMAPPED_BRAILLE = "\uFFFD";
const MAX_METADATA_BYTES = 16 * 1024 * 1024;
const MAX_TEXT_BYTES = 64 * 1024;
const MAX_ZW_SECRET_BYTES = 256;
const MAX_NONOGRAM_DIM = 15;
const MAX_FSM_TRANSITIONS = 256;
const MAX_FSM_INPUTS = 64;
const textEncoder = new TextEncoder();

let wasmReady = false;

export function markWasmReady(): void {
  wasmReady = true;
}

function utf8ByteLength(value: string): number {
  return textEncoder.encode(value).byteLength;
}

function toErrorMessage(err: unknown): string {
  if (typeof err === "string") {
    return err;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return "WASM execution error";
}

function runSafe<T>(fn: () => T): WasmResult<T> {
  try {
    return { ok: true, value: fn() };
  } catch (err: unknown) {
    return { ok: false, error: toErrorMessage(err) };
  }
}

function isValidCaesarShift(shift: number): boolean {
  return Number.isInteger(shift) && shift >= 1 && shift <= 25;
}

function isValidBrailleMask(bits: number): boolean {
  return Number.isInteger(bits) && bits >= 0 && bits <= 63;
}

function isValidRailCount(rails: number): boolean {
  return Number.isInteger(rails) && rails >= 2 && rails <= 10;
}

function isValidSudokuBox(boxRows: number, boxCols: number): boolean {
  if (!Number.isInteger(boxRows) || !Number.isInteger(boxCols)) {
    return false;
  }
  return (
    (boxRows === 2 && boxCols === 2) ||
    (boxRows === 2 && boxCols === 3) ||
    (boxRows === 3 && boxCols === 3)
  );
}

function isValidSlidingSize(size: number): boolean {
  return Number.isInteger(size) && size >= 2 && size <= 5;
}

function isIntegerMatrixInRange(
  matrix: readonly (readonly number[])[],
  min: number,
  max: number
): boolean {
  for (const row of matrix) {
    for (const val of row) {
      if (!Number.isInteger(val) || val < min || val > max) {
        return false;
      }
    }
  }
  return true;
}

export function createEngine(): EincryptorEngine {
  if (!wasmReady) {
    throw new Error("Eincryptor WASM module has not been initialized");
  }

  return {
    caesarEncode(input: string, shift: number): WasmResult<string> {
      if (!isValidCaesarShift(shift)) {
        return {
          ok: false,
          error: "Caesar shift must be an integer between 1 and 25",
        };
      }
      return runSafe(() => wasm.caesar_encode(input, shift));
    },
    caesarDecode(input: string, shift: number): WasmResult<string> {
      if (!isValidCaesarShift(shift)) {
        return {
          ok: false,
          error: "Caesar shift must be an integer between 1 and 25",
        };
      }
      return runSafe(() => wasm.caesar_decode(input, shift));
    },
    atbashTransform(input: string): string {
      return wasm.atbash_transform(input);
    },
    base64Encode(input: string): string {
      return wasm.base64_encode(input);
    },
    base64Decode(input: string): WasmResult<string> {
      return runSafe(() => wasm.base64_decode(input));
    },
    a1z26Encode(input: string): string {
      return wasm.a1z26_encode(input);
    },
    a1z26Decode(input: string): WasmResult<string> {
      return runSafe(() => wasm.a1z26_decode(input));
    },
    morseEncode(input: string): string {
      return wasm.morse_encode(input);
    },
    morseDecode(input: string): WasmResult<string> {
      return runSafe(() => wasm.morse_decode(input));
    },
    brailleLookup(bits: number): string {
      if (!isValidBrailleMask(bits)) {
        return UNMAPPED_BRAILLE;
      }
      return wasm.braille_lookup(bits);
    },
    runicEncode(input: string): string {
      return wasm.runic_encode(input);
    },
    runicDecode(input: string): WasmResult<string> {
      return runSafe(() => wasm.runic_decode(input));
    },
    vigenereEncode(input: string, key: string): WasmResult<string> {
      return runSafe(() => wasm.vigenere_encode(input, key));
    },
    vigenereDecode(input: string, key: string): WasmResult<string> {
      return runSafe(() => wasm.vigenere_decode(input, key));
    },
    hexEncode(input: string): string {
      return wasm.hex_encode(input);
    },
    hexDecode(input: string): WasmResult<string> {
      return runSafe(() => wasm.hex_decode(input));
    },
    binaryEncode(input: string): string {
      return wasm.binary_encode(input);
    },
    binaryDecode(input: string): WasmResult<string> {
      return runSafe(() => wasm.binary_decode(input));
    },
    railFenceEncode(input: string, rails: number): WasmResult<string> {
      if (!isValidRailCount(rails)) {
        return {
          ok: false,
          error: "Rail Fence rail count must be an integer between 2 and 10",
        };
      }
      return runSafe(() => wasm.rail_fence_encode(input, rails));
    },
    railFenceDecode(input: string, rails: number): WasmResult<string> {
      if (!isValidRailCount(rails)) {
        return {
          ok: false,
          error: "Rail Fence rail count must be an integer between 2 and 10",
        };
      }
      return runSafe(() => wasm.rail_fence_decode(input, rails));
    },
    rot47Transform(input: string): string {
      return wasm.rot47_transform(input);
    },
    verifyPuzzleSolvability(
      prompt: string,
      cipher: CipherId,
      answer: string
    ): WasmResult<SolvabilityResult> {
      const parsedCipher = CipherIdSchema.safeParse(cipher);
      if (!parsedCipher.success) {
        return { ok: false, error: "Unsupported cipher identifier" };
      }
      return runSafe(() => {
        const raw: unknown = wasm.verify_puzzle_solvability(
          prompt,
          parsedCipher.data,
          answer
        );
        return SolvabilityResultSchema.parse(raw);
      });
    },
    zeroWidthEncode(cover: string, secret: string): WasmResult<string> {
      if (secret.length === 0) {
        return { ok: false, error: "Secret payload must not be empty" };
      }
      if (utf8ByteLength(secret) > MAX_ZW_SECRET_BYTES) {
        return {
          ok: false,
          error: "Secret payload exceeds 256-byte limit",
        };
      }
      if (utf8ByteLength(cover) > MAX_TEXT_BYTES) {
        return {
          ok: false,
          error: "Cover text exceeds 64 KB size limit",
        };
      }
      return runSafe(() => wasm.zero_width_encode(cover, secret));
    },
    zeroWidthDecode(text: string): WasmResult<string> {
      if (utf8ByteLength(text) > MAX_TEXT_BYTES) {
        return {
          ok: false,
          error: "Zero-width input exceeds 64 KB size limit",
        };
      }
      return runSafe(() => wasm.zero_width_decode(text));
    },
    inspectFileMetadata(bytes: Uint8Array): WasmResult<MetadataReport> {
      if (!(bytes instanceof Uint8Array)) {
        return { ok: false, error: "File metadata input must be a Uint8Array" };
      }
      if (bytes.byteLength > MAX_METADATA_BYTES) {
        return {
          ok: false,
          error: "File metadata input exceeds 16 MB inspection limit",
        };
      }
      return runSafe(() => {
        const raw: unknown = wasm.inspect_file_metadata(bytes);
        return MetadataReportSchema.parse(raw);
      });
    },
    dtmfFrequencies(symbol: string): WasmResult<DtmfTone> {
      if (utf8ByteLength(symbol) > 64) {
        return { ok: false, error: "DTMF symbol input exceeds size limit" };
      }
      return runSafe(() => {
        const raw: unknown = wasm.dtmf_frequencies(symbol);
        return DtmfToneSchema.parse(raw);
      });
    },
    dtmfDecodePairs(pairsCsv: string): WasmResult<string> {
      if (utf8ByteLength(pairsCsv) > MAX_TEXT_BYTES) {
        return {
          ok: false,
          error: "DTMF pair payload exceeds 64 KB size limit",
        };
      }
      return runSafe(() => wasm.dtmf_decode_pairs(pairsCsv));
    },
    verifyNonogram(
      grid: readonly (readonly number[])[],
      rowClues: readonly (readonly number[])[],
      colClues: readonly (readonly number[])[]
    ): WasmResult<NonogramCheck> {
      const rows = grid.length;
      if (rows < 1 || rows > MAX_NONOGRAM_DIM) {
        return {
          ok: false,
          error: "Nonogram height must be between 1 and 15",
        };
      }
      const firstRow = grid[0];
      const cols = firstRow ? firstRow.length : 0;
      if (cols < 1 || cols > MAX_NONOGRAM_DIM) {
        return {
          ok: false,
          error: "Nonogram width must be between 1 and 15",
        };
      }
      for (const row of grid) {
        if (row.length !== cols) {
          return {
            ok: false,
            error: "Nonogram grid must be rectangular",
          };
        }
      }
      if (rowClues.length !== rows || colClues.length !== cols) {
        return {
          ok: false,
          error: "Nonogram clue counts must match grid dimensions",
        };
      }
      for (const clue of rowClues) {
        if (clue.length > MAX_NONOGRAM_DIM) {
          return {
            ok: false,
            error: "Nonogram row clue exceeds maximum length of 15",
          };
        }
      }
      for (const clue of colClues) {
        if (clue.length > MAX_NONOGRAM_DIM) {
          return {
            ok: false,
            error: "Nonogram column clue exceeds maximum length of 15",
          };
        }
      }
      if (!isIntegerMatrixInRange(grid, 0, 1)) {
        return {
          ok: false,
          error: "Nonogram grid cells must be integers 0 or 1",
        };
      }
      if (
        !isIntegerMatrixInRange(rowClues, 0, MAX_NONOGRAM_DIM) ||
        !isIntegerMatrixInRange(colClues, 0, MAX_NONOGRAM_DIM)
      ) {
        return {
          ok: false,
          error: "Nonogram clues must be integers between 0 and 15",
        };
      }
      return runSafe(() => {
        const raw: unknown = wasm.verify_nonogram(
          JSON.stringify(grid),
          JSON.stringify(rowClues),
          JSON.stringify(colClues)
        );
        return NonogramCheckSchema.parse(raw);
      });
    },
    verifySudoku(
      grid: readonly (readonly number[])[],
      boxRows: number,
      boxCols: number
    ): WasmResult<SudokuCheck> {
      if (!isValidSudokuBox(boxRows, boxCols)) {
        return {
          ok: false,
          error: "Sudoku box dimensions must be 2x2, 2x3, or 3x3 integers",
        };
      }
      const size = boxRows * boxCols;
      if (grid.length !== size) {
        return {
          ok: false,
          error: `Sudoku grid height must equal ${size}`,
        };
      }
      for (const row of grid) {
        if (row.length !== size) {
          return {
            ok: false,
            error: `Sudoku grid rows must each have length ${size}`,
          };
        }
      }
      if (!isIntegerMatrixInRange(grid, 0, size)) {
        return {
          ok: false,
          error: `Sudoku cells must be integers between 0 and ${size}`,
        };
      }
      return runSafe(() => {
        const raw: unknown = wasm.verify_sudoku(
          JSON.stringify(grid),
          boxRows,
          boxCols
        );
        return SudokuCheckSchema.parse(raw);
      });
    },
    checkSlidingPuzzle(
      tiles: readonly number[],
      size: number
    ): WasmResult<SlidingCheck> {
      if (!isValidSlidingSize(size)) {
        return {
          ok: false,
          error: "Sliding puzzle size must be an integer between 2 and 5",
        };
      }
      const total = size * size;
      if (tiles.length !== total) {
        return {
          ok: false,
          error: `Sliding puzzle must contain exactly ${total} tiles`,
        };
      }
      const maxTile = total - 1;
      for (const tile of tiles) {
        if (!Number.isInteger(tile) || tile < 0 || tile > maxTile) {
          return {
            ok: false,
            error: `Sliding puzzle tiles must be integers between 0 and ${maxTile}`,
          };
        }
      }
      return runSafe(() => {
        const raw: unknown = wasm.check_sliding_puzzle(
          JSON.stringify(tiles),
          size
        );
        return SlidingCheckSchema.parse(raw);
      });
    },
    evaluateStateMachine(
      transitions: readonly StateTransition[],
      start: string,
      accept: string,
      inputs: readonly string[]
    ): WasmResult<StateMachineResult> {
      if (start.trim().length === 0 || accept.trim().length === 0) {
        return {
          ok: false,
          error: "State machine start and accept states must not be empty",
        };
      }
      if (utf8ByteLength(start) > 256 || utf8ByteLength(accept) > 256) {
        return {
          ok: false,
          error: "State machine start or accept state exceeds 256-byte limit",
        };
      }
      if (transitions.length > MAX_FSM_TRANSITIONS) {
        return {
          ok: false,
          error: "State machine transitions exceed maximum count of 256",
        };
      }
      if (inputs.length > MAX_FSM_INPUTS) {
        return {
          ok: false,
          error: "State machine inputs exceed maximum length of 64",
        };
      }
      const transitionsJson = JSON.stringify(transitions);
      const inputsJson = JSON.stringify(inputs);
      if (
        utf8ByteLength(transitionsJson) > MAX_TEXT_BYTES ||
        utf8ByteLength(inputsJson) > MAX_TEXT_BYTES
      ) {
        return {
          ok: false,
          error: "State machine payload exceeds 64 KB size limit",
        };
      }
      return runSafe(() => {
        const raw: unknown = wasm.evaluate_state_machine(
          transitionsJson,
          start,
          accept,
          inputsJson
        );
        return StateMachineResultSchema.parse(raw);
      });
    },
  };
}
