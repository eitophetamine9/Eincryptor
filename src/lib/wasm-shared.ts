import * as wasm from "@/wasm/eincryptor_core";
import {
  SolvabilityResultSchema,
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
  verifyPuzzleSolvability(
    prompt: string,
    cipher: string,
    answer: string
  ): WasmResult<SolvabilityResult>;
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

export function createEngine(): EincryptorEngine {
  return {
    caesarEncode(input: string, shift: number): WasmResult<string> {
      return runSafe(() => wasm.caesar_encode(input, shift));
    },
    caesarDecode(input: string, shift: number): WasmResult<string> {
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
      return wasm.braille_lookup(bits & 0x3f);
    },
    verifyPuzzleSolvability(
      prompt: string,
      cipher: string,
      answer: string
    ): WasmResult<SolvabilityResult> {
      return runSafe(() => {
        const raw: unknown = wasm.verify_puzzle_solvability(
          prompt,
          cipher,
          answer
        );
        return SolvabilityResultSchema.parse(raw);
      });
    },
  };
}
