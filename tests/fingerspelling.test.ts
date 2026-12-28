import { describe, expect, it } from "vitest";
import {
  getAlphabetForVariant,
  tokenizeForFingerspelling,
} from "@/data/fingerspelling";
import { BRAILLE_REFERENCE, MORSE_CHEAT_SHEET } from "@/data/morse-reference";
import { getServerEngine } from "@/lib/wasm-server";

describe("Visual Codes and Morse reference integrity", () => {
  const engine = getServerEngine();

  it("differentiates ASL (26 glyphs) and FSL (28 glyphs including Ñ and NG)", () => {
    const asl = getAlphabetForVariant("asl");
    const fsl = getAlphabetForVariant("fsl");
    expect(asl).toHaveLength(26);
    expect(fsl).toHaveLength(28);

    const fslTokens = tokenizeForFingerspelling("NGAYON", "fsl").map(
      (entry) => entry.glyph
    );
    expect(fslTokens).toEqual(["NG", "A", "Y", "O", "N"]);

    const aslTokens = tokenizeForFingerspelling("NGAYON", "asl").map(
      (entry) => entry.glyph
    );
    expect(aslTokens).toEqual(["N", "G", "A", "Y", "O", "N"]);

    const nfdTokens = tokenizeForFingerspelling("NIN\u0303O", "fsl").map(
      (entry) => entry.glyph
    );
    expect(nfdTokens).toEqual(["N", "I", "Ñ", "O"]);
  });

  it("matches every Braille reference bitmask against Rust/WASM brailleLookup", () => {
    for (const item of BRAILLE_REFERENCE) {
      expect(engine.brailleLookup(item.bits)).toBe(item.letter);
    }
  });

  it("matches every Morse cheat-sheet entry against Rust/WASM encode and decode", () => {
    for (const item of MORSE_CHEAT_SHEET) {
      expect(engine.morseEncode(item.symbol)).toBe(item.code);
      expect(engine.morseDecode(item.code)).toEqual({
        ok: true,
        value: item.symbol,
      });
    }
  });
});
