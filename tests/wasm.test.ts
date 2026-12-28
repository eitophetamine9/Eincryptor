import { describe, expect, it } from "vitest";
import { getServerEngine } from "@/lib/wasm-server";

describe("eincryptor-core WASM engine", () => {
  const engine = getServerEngine();

  it("encodes and decodes Caesar shifts 1 to 25 and rejects invalid shifts", () => {
    const encoded = engine.caesarEncode("Obsidian Cipher 2026", 13);
    expect(encoded).toEqual({ ok: true, value: "Bofvqvna Pvcure 2026" });
    if (encoded.ok) {
      expect(engine.caesarDecode(encoded.value, 13)).toEqual({
        ok: true,
        value: "Obsidian Cipher 2026",
      });
    }
    for (const invalid of [0, 26, -1, 256, 257, 259, -255, 1.5, Number.NaN]) {
      expect(engine.caesarEncode("TEST", invalid).ok).toBe(false);
      expect(engine.caesarDecode("TEST", invalid).ok).toBe(false);
    }
  });

  it("transforms Atbash symmetrically", () => {
    const cipher = engine.atbashTransform("Eincryptor");
    expect(cipher).toBe("Vrmxibkgli");
    expect(engine.atbashTransform(cipher)).toBe("Eincryptor");
  });

  it("roundtrips Base64 and rejects malformed strings", () => {
    const encoded = engine.base64Encode("TopHat Raccoon");
    expect(engine.base64Decode(encoded)).toEqual({
      ok: true,
      value: "TopHat Raccoon",
    });
    expect(engine.base64Decode("!!!not-base64!!!").ok).toBe(false);
  });

  it("encodes and decodes A1Z26 and rejects malformed separators", () => {
    const encoded = engine.a1z26Encode("ARG LAB");
    expect(encoded).toBe("1-18-7 12-1-2");
    expect(engine.a1z26Decode(encoded)).toEqual({ ok: true, value: "ARG LAB" });
    for (const bad of ["0-27", "---", "///", "-1", "1.5", "+1-+2", "8--5"]) {
      expect(engine.a1z26Decode(bad).ok).toBe(false);
    }
  });

  it("encodes and decodes ITU Morse code and rejects delimiter-only input", () => {
    const encoded = engine.morseEncode("SOS ARG");
    expect(encoded).toBe("... --- ... / .- .-. --.");
    expect(engine.morseDecode(encoded)).toEqual({ ok: true, value: "SOS ARG" });
    expect(engine.morseDecode("........").ok).toBe(false);
    expect(engine.morseDecode("/").ok).toBe(false);
  });

  it("maps valid 6-dot Braille bitmasks and rejects out-of-range masks", () => {
    expect(engine.brailleLookup(0x01)).toBe("A");
    expect(engine.brailleLookup(0x13)).toBe("H");
    expect(engine.brailleLookup(0x3a)).toBe("W");
    expect(engine.brailleLookup(0x00)).toBe(" ");
    for (const invalid of [64, 65, 255, -1, -63, 1.9, Number.NaN, Infinity]) {
      expect(engine.brailleLookup(invalid)).toBe("\uFFFD");
    }
  });

  it("verifies deterministic puzzle solvability without false positives", () => {
    const caesarCheck = engine.verifyPuzzleSolvability(
      "Time 12:30 - Clue: KHOOR ZRUOG",
      "caesar",
      "hello world"
    );
    expect(caesarCheck.ok).toBe(true);
    if (caesarCheck.ok) {
      expect(caesarCheck.value.solvable).toBe(true);
      expect(caesarCheck.value.detected_shift).toBe(3);
    }

    const quoteCheck = engine.verifyPuzzleSolvability(
      "Don't miss 'KHOOR ZRUOG' today",
      "caesar",
      "HELLO WORLD"
    );
    expect(quoteCheck.ok).toBe(true);
    if (quoteCheck.ok) {
      expect(quoteCheck.value.solvable).toBe(true);
    }

    const numericOnly = engine.verifyPuzzleSolvability("12345", "caesar", "12345");
    expect(numericOnly.ok).toBe(true);
    if (numericOnly.ok) {
      expect(numericOnly.value.solvable).toBe(false);
      expect(numericOnly.value.detected_shift).toBeNull();
    }

    const mismatch = engine.verifyPuzzleSolvability("Clue: KHOOR", "caesar", "INVALID");
    expect(mismatch.ok).toBe(true);
    if (mismatch.ok) {
      expect(mismatch.value.solvable).toBe(false);
      expect(mismatch.value.detected_shift).toBeNull();
    }
  });
});
