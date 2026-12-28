import { describe, expect, it } from "vitest";
import { ELDER_FUTHARK_RUNES } from "@/data/runes";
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

  it("encodes and decodes Elder Futhark runes and matches reference keypad", () => {
    const runes = engine.runicEncode("THING RUNE");
    expect(runes).toBe("ᚦᛁᛜ ᚱᚢᚾᛖ");
    expect(engine.runicDecode(runes)).toEqual({ ok: true, value: "THING RUNE" });
    expect(engine.runicDecode("PLAIN TEXT").ok).toBe(false);

    for (const entry of ELDER_FUTHARK_RUNES) {
      expect(engine.runicDecode(entry.rune)).toEqual({
        ok: true,
        value: entry.latin,
      });
    }
  });

  it("encodes and decodes Vigenere, Hex, Binary, Rail Fence, and ROT47", () => {
    const vig = engine.vigenereEncode("Attack at Dawn!", "LEMON");
    expect(vig).toEqual({ ok: true, value: "Lxfopv ef Rnhr!" });
    if (vig.ok) {
      expect(engine.vigenereDecode(vig.value, "LEMON")).toEqual({
        ok: true,
        value: "Attack at Dawn!",
      });
    }
    expect(engine.vigenereEncode("TEST", "123").ok).toBe(false);

    const hex = engine.hexEncode("ARG");
    expect(hex).toBe("41 52 47");
    expect(engine.hexDecode(hex)).toEqual({ ok: true, value: "ARG" });
    for (const badHex of ["415", "480x49", "40x1", "48 0x", "0x0x48", "4-1"]) {
      expect(engine.hexDecode(badHex).ok).toBe(false);
    }

    const bin = engine.binaryEncode("HI");
    expect(bin).toBe("01001000 01001001");
    expect(engine.binaryDecode(bin)).toEqual({ ok: true, value: "HI" });
    expect(engine.binaryDecode("0101").ok).toBe(false);

    const rf = engine.railFenceEncode("WEAREDISCOVEREDFLEEATONCE", 3);
    expect(rf).toEqual({ ok: true, value: "WECRLTEERDSOEEFEAOCAIVDEN" });
    if (rf.ok) {
      expect(engine.railFenceDecode(rf.value, 3)).toEqual({
        ok: true,
        value: "WEAREDISCOVEREDFLEEATONCE",
      });
    }
    for (const badRails of [0, 1, 11, -3, 258, 2.5, Number.NaN]) {
      expect(engine.railFenceEncode("HELLO", badRails).ok).toBe(false);
      expect(engine.railFenceDecode("HELLO", badRails).ok).toBe(false);
    }

    const r47 = engine.rot47Transform("Eincryptor #42!");
    expect(engine.rot47Transform(r47)).toBe("Eincryptor #42!");
  });

  it("verifies deterministic puzzle solvability across classic and extended ciphers", () => {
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

    const runicCheck = engine.verifyPuzzleSolvability(
      "Tablet: ᚦᛁᛜ ᚱᚢᚾᛖ",
      "auto",
      "THING RUNE"
    );
    expect(runicCheck.ok).toBe(true);
    if (runicCheck.ok) {
      expect(runicCheck.value.solvable).toBe(true);
      expect(runicCheck.value.matched_cipher).toBe("runic");
    }

    const hexCheck = engine.verifyPuzzleSolvability(
      "48 45 4C 4C 4F",
      "auto",
      "HELLO"
    );
    expect(hexCheck.ok).toBe(true);
    if (hexCheck.ok) {
      expect(hexCheck.value.solvable).toBe(true);
      expect(hexCheck.value.matched_cipher).toBe("hex");
    }

    const numericOnly = engine.verifyPuzzleSolvability("12345", "caesar", "12345");
    expect(numericOnly.ok).toBe(true);
    if (numericOnly.ok) {
      expect(numericOnly.value.solvable).toBe(false);
      expect(numericOnly.value.detected_shift).toBeNull();
    }

    for (const [prompt, answer] of [
      ["HELLO!", "HELLO"],
      ["A B", "AB"],
      ["123", "AB"],
      ["480x49", "HI"],
    ] as const) {
      const check = engine.verifyPuzzleSolvability(prompt, "auto", answer);
      expect(check.ok).toBe(true);
      if (check.ok) {
        expect(check.value.solvable).toBe(false);
      }
    }
  });
});
