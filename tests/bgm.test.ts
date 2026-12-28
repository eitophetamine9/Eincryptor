import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BGM_STORAGE_KEY,
  DEFAULT_BGM_VOLUME,
  clampVolume,
  readStoredVolume,
  writeStoredVolume,
} from "@/lib/bgm-prefs";

describe("Detective noir BGM preferences and audio asset", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("clamps volume cleanly to [0, 1] and falls back on non-finite values", () => {
    expect(clampVolume(-0.4)).toBe(0);
    expect(clampVolume(1.8)).toBe(1);
    expect(clampVolume(0.456)).toBe(0.46);
    expect(clampVolume(Number.NaN)).toBe(DEFAULT_BGM_VOLUME);
    expect(clampVolume(Infinity)).toBe(DEFAULT_BGM_VOLUME);
  });

  it("persists and restores volume safely, falling back on blank, invalid, or throwing storage", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
      },
    });

    expect(readStoredVolume()).toBe(DEFAULT_BGM_VOLUME);

    store.set(BGM_STORAGE_KEY, "");
    expect(readStoredVolume()).toBe(DEFAULT_BGM_VOLUME);

    store.set(BGM_STORAGE_KEY, "   ");
    expect(readStoredVolume()).toBe(DEFAULT_BGM_VOLUME);

    store.set(BGM_STORAGE_KEY, "not-a-number");
    expect(readStoredVolume()).toBe(DEFAULT_BGM_VOLUME);

    writeStoredVolume(0.62);
    expect(store.get(BGM_STORAGE_KEY)).toBe("0.62");
    expect(readStoredVolume()).toBe(0.62);

    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => {
          throw new Error("SecurityError");
        },
        setItem: () => {
          throw new Error("SecurityError");
        },
      },
    });
    expect(readStoredVolume()).toBe(DEFAULT_BGM_VOLUME);
    expect(() => writeStoredVolume(0.5)).not.toThrow();
  });

  it("ships a valid non-empty MP3 file at public/audio/detective-noir.mp3", () => {
    const mp3Path = path.join(process.cwd(), "public", "audio", "detective-noir.mp3");
    expect(existsSync(mp3Path)).toBe(true);
    const header = readFileSync(mp3Path).subarray(0, 3);
    const isId3 = header.toString("ascii") === "ID3";
    const isMpegSync = header[0] === 0xff && ((header[1] ?? 0) & 0xe0) === 0xe0;
    expect(isId3 || isMpegSync).toBe(true);
  });
});
