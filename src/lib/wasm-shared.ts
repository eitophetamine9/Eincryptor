import * as wasm from "@/wasm/eincryptor_core";
import {
  CipherIdSchema,
  SolvabilityResultSchema,
  type CipherId,
  type SolvabilityResult,
  type WasmResult,
} from "@/types/cipher";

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
}

const UNMAPPED_BRAILLE = "\uFFFD";

let wasmReady = false;

export function markWasmReady(): void {
  wasmReady = true;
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
  };
}
