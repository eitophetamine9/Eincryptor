export interface SpectrogramSynthOptions {
  readonly sampleRate?: number;
  readonly durationSec?: number;
  readonly minFreqHz?: number;
  readonly maxFreqHz?: number;
}

export interface SpectrogramSynthResult {
  readonly samples: Float32Array;
  readonly sampleRate: number;
  readonly durationSec: number;
  readonly normalizedText: string;
  readonly minFreqHz: number;
  readonly maxFreqHz: number;
}

export interface SpectrogramComputeOptions {
  readonly fftSize?: number;
  readonly maxFrames?: number;
}

export interface SpectrogramData {
  readonly bins: number;
  readonly frames: number;
  readonly sampleRate: number;
  readonly fftSize: number;
  readonly magnitudes: Float32Array;
  readonly maxMagnitude: number;
}

export interface SstvMetadata {
  readonly modeName: string;
  readonly visCode: number;
  readonly visHex: string;
  readonly syncHz: number;
  readonly blackHz: number;
  readonly whiteHz: number;
  readonly lineDurationMs: number;
  readonly callsign: string;
  readonly shiftedPayload: string;
  readonly caesarShift: number;
}

export interface SstvTransmission {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8ClampedArray;
  readonly metadata: SstvMetadata;
}

export interface SstvToneSegment {
  readonly startSec: number;
  readonly durationSec: number;
  readonly frequencyHz: number;
  readonly gain: number;
}

export interface NumbersStationPreset {
  readonly id: string;
  readonly name: string;
  readonly frequencyLabel: string;
  readonly callsign: string;
  readonly groups: string;
  readonly cipherText: string;
  readonly hint: string;
  readonly expectedShift: number;
  readonly expectedPlaintext: string;
}

export interface FrameClueEntry {
  readonly frameNumber: number;
  readonly timecode: string;
  readonly signalDb: number;
  readonly carrierLabel: string;
  readonly seed: number;
  readonly isAnomaly: boolean;
  readonly hiddenGlyph: string | null;
  readonly caption: string;
}

export interface SubtitleCue {
  readonly index: number;
  readonly startMs: number;
  readonly endMs: number;
  readonly durationMs: number;
  readonly text: string;
  readonly hiddenTag: string | null;
  readonly isFlashCue: boolean;
}

export const SPECTROGRAM_DEFAULT_SAMPLE_RATE = 16000;
export const SPECTROGRAM_DEFAULT_MIN_HZ = 1200;
export const SPECTROGRAM_DEFAULT_MAX_HZ = 5200;
export const SPECTROGRAM_MAX_CHARS = 20;
export const SSTV_WIDTH = 120;
export const SSTV_HEIGHT = 80;
export const FLASH_CUE_THRESHOLD_MS = 250;
export const SUBTITLE_MAX_CHARS = 200000;
export const SUBTITLE_MAX_CUES = 500;

export function clampFinite(
  value: number,
  min: number,
  max: number,
  fallback: number
): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

const BITMAP_FONT_5X7: Readonly<Record<string, readonly string[]>> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

const EMPTY_GLYPH: readonly string[] = [
  "00000",
  "00000",
  "00000",
  "00000",
  "00000",
  "00000",
  "00000",
];

export function normalizeSpectrogramText(raw: string): string {
  const upper = raw.toUpperCase();
  let result = "";
  for (let i = 0; i < upper.length && result.length < SPECTROGRAM_MAX_CHARS; i += 1) {
    const ch = upper.charAt(i);
    if (ch in BITMAP_FONT_5X7) {
      result += ch;
    } else if (/\s/.test(ch)) {
      result += " ";
    }
  }
  return result.trim();
}

function getGlyph(ch: string): readonly string[] {
  return BITMAP_FONT_5X7[ch] ?? EMPTY_GLYPH;
}

function buildTextBitmapColumns(text: string): boolean[][] {
  const columns: boolean[][] = [];
  const pushBlank = () => {
    columns.push([false, false, false, false, false, false, false]);
  };

  pushBlank();
  pushBlank();
  for (let idx = 0; idx < text.length; idx += 1) {
    const glyph = getGlyph(text.charAt(idx));
    for (let col = 0; col < 5; col += 1) {
      const columnBits: boolean[] = [];
      for (let row = 0; row < 7; row += 1) {
        const rowStr = glyph[row] ?? "00000";
        columnBits.push(rowStr.charAt(col) === "1");
      }
      columns.push(columnBits);
    }
    pushBlank();
  }
  pushBlank();
  return columns;
}

export function synthesizeSpectrogramAudio(
  text: string,
  options?: SpectrogramSynthOptions
): SpectrogramSynthResult {
  const sampleRate = Math.round(
    clampFinite(
      options?.sampleRate ?? SPECTROGRAM_DEFAULT_SAMPLE_RATE,
      8000,
      48000,
      SPECTROGRAM_DEFAULT_SAMPLE_RATE
    )
  );
  const nyquist = sampleRate / 2;
  const minFreqHz = clampFinite(
    options?.minFreqHz ?? SPECTROGRAM_DEFAULT_MIN_HZ,
    200,
    nyquist - 500,
    Math.min(SPECTROGRAM_DEFAULT_MIN_HZ, nyquist - 500)
  );
  const maxFreqHz = clampFinite(
    options?.maxFreqHz ?? SPECTROGRAM_DEFAULT_MAX_HZ,
    minFreqHz + 400,
    nyquist - 100,
    Math.min(Math.max(SPECTROGRAM_DEFAULT_MAX_HZ, minFreqHz + 400), nyquist - 100)
  );

  const normalizedText = normalizeSpectrogramText(text);
  const defaultDuration = Math.max(
    1.4,
    Math.min(5.5, normalizedText.length * 0.22 + 0.7)
  );
  const durationSec = clampFinite(
    options?.durationSec ?? defaultDuration,
    0.4,
    10,
    defaultDuration
  );
  const totalSamples = Math.max(256, Math.round(sampleRate * durationSec));
  const samples = new Float32Array(totalSamples);

  if (normalizedText.length === 0) {
    return {
      samples,
      sampleRate,
      durationSec,
      normalizedText,
      minFreqHz,
      maxFreqHz,
    };
  }

  const columns = buildTextBitmapColumns(normalizedText);
  const colCount = Math.max(1, columns.length);
  const samplesPerCol = totalSamples / colCount;
  const bandMargin = Math.min(120, (maxFreqHz - minFreqHz) * 0.05);
  const innerMin = minFreqHz + bandMargin;
  const innerMax = maxFreqHz - bandMargin;
  const subSpreadHz = Math.min(35, bandMargin * 0.45);
  const twoPi = Math.PI * 2;

  const rowFreqs: number[] = [];
  for (let row = 0; row < 7; row += 1) {
    const frac = 1 - row / 6;
    rowFreqs.push(innerMin + frac * (innerMax - innerMin));
  }

  let peak = 0;
  for (let colIdx = 0; colIdx < colCount; colIdx += 1) {
    const colBits = columns[colIdx];
    if (!colBits) {
      continue;
    }
    const activeRows: number[] = [];
    for (let row = 0; row < 7; row += 1) {
      if (colBits[row]) {
        activeRows.push(row);
      }
    }
    if (activeRows.length === 0) {
      continue;
    }

    const startSample = Math.floor(colIdx * samplesPerCol);
    const endSample = Math.min(
      totalSamples,
      Math.floor((colIdx + 1) * samplesPerCol)
    );
    const span = Math.max(1, endSample - startSample);
    const taperLen = Math.max(1, Math.floor(span * 0.2));

    for (let i = 0; i < span; i += 1) {
      const sampleIdx = startSample + i;
      let env = 1;
      if (i < taperLen) {
        env = 0.5 * (1 - Math.cos((Math.PI * i) / taperLen));
      } else if (i >= span - taperLen) {
        const tailIdx = span - 1 - i;
        env = 0.5 * (1 - Math.cos((Math.PI * tailIdx) / taperLen));
      }

      const t = sampleIdx / sampleRate;
      let sum = 0;
      for (let r = 0; r < activeRows.length; r += 1) {
        const rowIndex = activeRows[r] ?? 0;
        const centerHz = rowFreqs[rowIndex] ?? innerMin;
        const phaseBase = rowIndex * 1.137 + colIdx * 0.31;
        sum += Math.sin(twoPi * centerHz * t + phaseBase);
        sum +=
          0.45 *
          Math.sin(twoPi * (centerHz - subSpreadHz) * t + phaseBase + 0.7);
        sum +=
          0.45 *
          Math.sin(twoPi * (centerHz + subSpreadHz) * t + phaseBase + 1.4);
      }
      const value = (samples[sampleIdx] ?? 0) + sum * env;
      samples[sampleIdx] = value;
      const absVal = Math.abs(value);
      if (absVal > peak) {
        peak = absVal;
      }
    }
  }

  if (peak > 0) {
    const scale = 0.85 / peak;
    for (let i = 0; i < totalSamples; i += 1) {
      samples[i] = (samples[i] ?? 0) * scale;
    }
  }

  return {
    samples,
    sampleRate,
    durationSec,
    normalizedText,
    minFreqHz,
    maxFreqHz,
  };
}

export function encodeMonoWav(
  samples: Float32Array,
  sampleRate: number
): Uint8Array {
  const safeRate = Math.round(
    clampFinite(sampleRate, 8000, 192000, SPECTROGRAM_DEFAULT_SAMPLE_RATE)
  );
  const dataByteLength = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);
  const out = new Uint8Array(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      out[offset + i] = text.charCodeAt(i) & 0xff;
    }
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, safeRate, true);
  view.setUint32(28, safeRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = clampFinite(samples[i] ?? 0, -1, 1, 0);
    const pcm =
      clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    view.setInt16(offset, pcm, true);
    offset += 2;
  }

  return out;
}

function normalizePowerOfTwo(size: number): number {
  const clamped = Math.round(clampFinite(size, 64, 2048, 512));
  let p = 64;
  while (p < clamped && p < 2048) {
    p <<= 1;
  }
  return p;
}

export function fftRadix2(real: Float32Array, imag: Float32Array): void {
  const n = real.length;
  if (n <= 1 || (n & (n - 1)) !== 0 || imag.length !== n) {
    return;
  }

  let j = 0;
  for (let i = 1; i < n; i += 1) {
    let bit = n >> 1;
    while ((j & bit) !== 0) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = real[i] ?? 0;
      const ti = imag[i] ?? 0;
      real[i] = real[j] ?? 0;
      imag[i] = imag[j] ?? 0;
      real[j] = tr;
      imag[j] = ti;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (-2 * Math.PI) / len;
    const wStepR = Math.cos(angle);
    const wStepI = Math.sin(angle);

    for (let start = 0; start < n; start += len) {
      let wr = 1;
      let wi = 0;
      for (let k = 0; k < half; k += 1) {
        const evenIdx = start + k;
        const oddIdx = evenIdx + half;
        const er = real[evenIdx] ?? 0;
        const ei = imag[evenIdx] ?? 0;
        const orVal = real[oddIdx] ?? 0;
        const oiVal = imag[oddIdx] ?? 0;

        const tr = wr * orVal - wi * oiVal;
        const ti = wr * oiVal + wi * orVal;

        real[evenIdx] = er + tr;
        imag[evenIdx] = ei + ti;
        real[oddIdx] = er - tr;
        imag[oddIdx] = ei - ti;

        const nextWr = wr * wStepR - wi * wStepI;
        wi = wr * wStepI + wi * wStepR;
        wr = nextWr;
      }
    }
  }
}

export function computeSpectrogram(
  samples: Float32Array,
  sampleRate: number,
  options?: SpectrogramComputeOptions
): SpectrogramData {
  const safeRate = Math.round(
    clampFinite(sampleRate, 8000, 192000, SPECTROGRAM_DEFAULT_SAMPLE_RATE)
  );
  const fftSize = normalizePowerOfTwo(options?.fftSize ?? 512);
  const bins = fftSize >> 1;
  const maxFrames = Math.round(
    clampFinite(options?.maxFrames ?? 280, 16, 512, 280)
  );

  if (samples.length === 0) {
    return {
      bins,
      frames: 0,
      sampleRate: safeRate,
      fftSize,
      magnitudes: new Float32Array(0),
      maxMagnitude: 0,
    };
  }

  const baseHop = Math.max(32, fftSize >> 2);
  const rawSpan = Math.max(0, samples.length - fftSize);
  let hopSize = baseHop;
  const estimatedFrames = Math.floor(rawSpan / baseHop) + 1;
  if (estimatedFrames > maxFrames) {
    hopSize = Math.max(baseHop, Math.ceil(rawSpan / Math.max(1, maxFrames - 1)));
  }

  const frames = Math.min(maxFrames, Math.floor(rawSpan / hopSize) + 1);
  const magnitudes = new Float32Array(frames * bins);
  const windowWeights = new Float32Array(fftSize);
  const invDenom = 1 / Math.max(1, fftSize - 1);
  for (let i = 0; i < fftSize; i += 1) {
    windowWeights[i] = 0.5 * (1 - Math.cos(2 * Math.PI * i * invDenom));
  }

  const real = new Float32Array(fftSize);
  const imag = new Float32Array(fftSize);
  const normScale = 2 / fftSize;
  let maxMagnitude = 0;

  for (let frame = 0; frame < frames; frame += 1) {
    const start = frame * hopSize;
    for (let i = 0; i < fftSize; i += 1) {
      const idx = start + i;
      const rawSample = idx < samples.length ? (samples[idx] ?? 0) : 0;
      const safeSample = Number.isFinite(rawSample) ? rawSample : 0;
      real[i] = safeSample * (windowWeights[i] ?? 0);
      imag[i] = 0;
    }
    fftRadix2(real, imag);

    const frameOffset = frame * bins;
    for (let bin = 0; bin < bins; bin += 1) {
      const re = real[bin] ?? 0;
      const im = imag[bin] ?? 0;
      const mag = Math.hypot(re, im) * normScale;
      const safeMag = Number.isFinite(mag) ? mag : 0;
      magnitudes[frameOffset + bin] = safeMag;
      if (safeMag > maxMagnitude) {
        maxMagnitude = safeMag;
      }
    }
  }

  return {
    bins,
    frames,
    sampleRate: safeRate,
    fftSize,
    magnitudes,
    maxMagnitude,
  };
}

function hashSeed(input: string, extraA: number, extraB: number): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= extraA >>> 0;
  h = Math.imul(h, 16777619) >>> 0;
  h ^= extraB >>> 0;
  h = Math.imul(h, 16777619) >>> 0;
  return h === 0 ? 0x9e3779b9 : h;
}

function createPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function applyCaesarShiftText(input: string, shift: number): string {
  const bounded = clampFinite(shift, -1000000, 1000000, 0);
  const normalizedShift = ((Math.round(bounded) % 26) + 26) % 26;
  let out = "";
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      out += String.fromCharCode(((code - 65 + normalizedShift) % 26) + 65);
    } else if (code >= 97 && code <= 122) {
      out += String.fromCharCode(((code - 97 + normalizedShift) % 26) + 97);
    } else {
      out += input.charAt(i);
    }
  }
  return out;
}

function clampByte(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  if (value >= 255) {
    return 255;
  }
  return Math.round(value);
}

function paintBitmapText(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  text: string,
  startX: number,
  startY: number,
  color: readonly [number, number, number],
  scale = 1
): void {
  const clean = text.toUpperCase();
  let cursorX = startX;
  for (let idx = 0; idx < clean.length; idx += 1) {
    const ch = clean.charAt(idx);
    const glyph = getGlyph(ch in BITMAP_FONT_5X7 ? ch : " ");
    for (let row = 0; row < 7; row += 1) {
      const rowStr = glyph[row] ?? "00000";
      for (let col = 0; col < 5; col += 1) {
        if (rowStr.charAt(col) !== "1") {
          continue;
        }
        for (let sy = 0; sy < scale; sy += 1) {
          for (let sx = 0; sx < scale; sx += 1) {
            const px = cursorX + col * scale + sx;
            const py = startY + row * scale + sy;
            if (px >= 0 && px < width && py >= 0 && py < height) {
              const offset = (py * width + px) * 4;
              pixels[offset] = color[0];
              pixels[offset + 1] = color[1];
              pixels[offset + 2] = color[2];
              pixels[offset + 3] = 255;
            }
          }
        }
      }
    }
    cursorX += 6 * scale;
  }
}

export function generateSstvTransmission(
  payloadText: string,
  noiseLevel: number,
  caesarShift: number
): SstvTransmission {
  const width = SSTV_WIDTH;
  const height = SSTV_HEIGHT;
  const clampedNoise = clampFinite(noiseLevel, 0, 1, 0);
  const boundedShift = clampFinite(caesarShift, -1000000, 1000000, 0);
  const safeShift = ((Math.round(boundedShift) % 26) + 26) % 26;
  const baseText = (payloadText.trim() || "OBSIDIAN RELAY")
    .toUpperCase()
    .slice(0, 32);
  const shiftedPayload = applyCaesarShiftText(baseText, safeShift);
  const callsign = "UVB-76";
  const visCode = 44;

  const pixels = new Uint8ClampedArray(width * height * 4);
  const seed = hashSeed(
    shiftedPayload,
    Math.round(clampedNoise * 10000),
    safeShift * 131 + visCode
  );
  const rand = createPrng(seed);

  const calibrationPalette: readonly (readonly [number, number, number])[] = [
    [220, 220, 220],
    [210, 195, 70],
    [74, 222, 128],
    [56, 189, 248],
    [168, 85, 247],
    [239, 68, 68],
    [32, 32, 36],
  ];

  for (let y = 0; y < height; y += 1) {
    const scanShimmer =
      (y % 2 === 0 ? 1 : 0.84) + Math.sin(y * 0.35 + safeShift) * 0.06;
    const isSyncBand = y >= 0 && y < 6;
    const isBorder = y === 7 || y === 20 || y === 64 || y === 78;

    for (let x = 0; x < width; x += 1) {
      let r = 8;
      let g = 10;
      let b = 12;

      if (x < 4) {
        const pulse = y % 4 === 0 ? 190 : 52;
        r = pulse;
        g = pulse;
        b = pulse;
      } else if (isSyncBand) {
        const barIdx = Math.min(
          calibrationPalette.length - 1,
          Math.floor(((x - 4) / (width - 4)) * calibrationPalette.length)
        );
        const swatch = calibrationPalette[barIdx] ?? [40, 40, 40];
        r = swatch[0];
        g = swatch[1];
        b = swatch[2];
      } else if (isBorder) {
        r = 38;
        g = 62;
        b = 48;
      } else {
        const gridLine = x % 16 === 0 || y % 12 === 0 ? 12 : 0;
        const carrierWave = Math.round(
          Math.sin(x * 0.14 + y * 0.21 + safeShift) * 8 + 10
        );
        r = 6 + gridLine + Math.max(0, carrierWave >> 1);
        g = 12 + gridLine + carrierWave;
        b = 11 + gridLine + Math.max(0, carrierWave >> 1);
      }

      const offset = (y * width + x) * 4;
      pixels[offset] = clampByte(r * scanShimmer);
      pixels[offset + 1] = clampByte(g * scanShimmer);
      pixels[offset + 2] = clampByte(b * scanShimmer);
      pixels[offset + 3] = 255;
    }
  }

  paintBitmapText(
    pixels,
    width,
    height,
    `${callsign} VIS:2C`,
    8,
    10,
    [74, 222, 128],
    1
  );

  const lineOne = shiftedPayload.slice(0, 17);
  const lineTwo = shiftedPayload.slice(17, 34);
  paintBitmapText(pixels, width, height, lineOne, 8, 28, [244, 244, 245], 1);
  if (lineTwo.length > 0) {
    paintBitmapText(pixels, width, height, lineTwo, 8, 42, [212, 212, 216], 1);
  }

  const shiftTag = `SHIFT:${String(safeShift).padStart(2, "0")} M1`;
  paintBitmapText(pixels, width, height, shiftTag, 8, 68, [161, 161, 170], 1);

  if (clampedNoise > 0) {
    for (let y = 0; y < height; y += 1) {
      const lineBurst = rand() < clampedNoise * 0.22 ? clampedNoise * 130 : 0;
      for (let x = 0; x < width; x += 1) {
        const offset = (y * width + x) * 4;
        const grain = (rand() - 0.5) * 210 * clampedNoise;
        const impulse =
          rand() < clampedNoise * 0.08 ? (rand() > 0.5 ? 160 : -120) : 0;
        const delta =
          grain + impulse + (lineBurst > 0 ? (rand() - 0.4) * lineBurst : 0);
        pixels[offset] = clampByte((pixels[offset] ?? 0) + delta);
        pixels[offset + 1] = clampByte((pixels[offset + 1] ?? 0) + delta * 1.05);
        pixels[offset + 2] = clampByte((pixels[offset + 2] ?? 0) + delta * 0.92);
        pixels[offset + 3] = 255;
      }
    }
  }

  return {
    width,
    height,
    pixels,
    metadata: {
      modeName: "Martin M1",
      visCode,
      visHex: "0x2C",
      syncHz: 1200,
      blackHz: 1500,
      whiteHz: 2300,
      lineDurationMs: 446.4,
      callsign,
      shiftedPayload,
      caesarShift: safeShift,
    },
  };
}

export function buildSstvToneSchedule(
  transmission: SstvTransmission,
  durationSec = 2.4
): readonly SstvToneSegment[] {
  const safeDuration = clampFinite(durationSec, 0.8, 6, 2.4);
  const segments: SstvToneSegment[] = [];
  let cursor = 0;

  const pushSeg = (dur: number, freq: number, gain: number) => {
    segments.push({
      startSec: cursor,
      durationSec: dur,
      frequencyHz: freq,
      gain,
    });
    cursor += dur;
  };

  pushSeg(0.12, 1900, 0.16);
  pushSeg(0.03, 1200, 0.14);
  pushSeg(0.12, 1900, 0.16);

  const visBits = transmission.metadata.visCode;
  for (let bit = 0; bit < 7; bit += 1) {
    const isOne = ((visBits >> bit) & 1) === 1;
    pushSeg(0.03, isOne ? 1100 : 1300, 0.14);
  }
  pushSeg(0.03, 1200, 0.14);

  const remaining = Math.max(0.3, safeDuration - cursor);
  const sampleRows = 28;
  const rowStepDur = remaining / sampleRows;
  const { width, height, pixels, metadata } = transmission;

  for (let i = 0; i < sampleRows; i += 1) {
    const y = Math.min(height - 1, Math.floor((i / sampleRows) * height));
    let lumaSum = 0;
    const cols = 12;
    for (let c = 0; c < cols; c += 1) {
      const x = Math.min(width - 1, Math.floor((c / cols) * width));
      const idx = (y * width + x) * 4;
      const r = pixels[idx] ?? 0;
      const g = pixels[idx + 1] ?? 0;
      const b = pixels[idx + 2] ?? 0;
      lumaSum += (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    }
    const avgLuma = lumaSum / cols;
    const freq =
      metadata.blackHz + avgLuma * (metadata.whiteHz - metadata.blackHz);
    pushSeg(rowStepDur, Math.round(freq), 0.13);
  }

  return segments;
}

export function playSstvPreview(
  schedule: readonly SstvToneSegment[],
  noiseLevel: number,
  onComplete?: () => void
): () => void {
  if (typeof window === "undefined" || schedule.length === 0) {
    onComplete?.();
    return () => {};
  }
  const AudioCtor = window.AudioContext;
  if (!AudioCtor) {
    onComplete?.();
    return () => {};
  }

  let ctx: AudioContext | null = null;
  let osc: OscillatorNode | null = null;
  let toneGain: GainNode | null = null;
  let noiseSource: AudioBufferSourceNode | null = null;
  let noiseGain: GainNode | null = null;
  let timerId: number | null = null;
  let disposed = false;

  const cleanup = () => {
    if (disposed) {
      return;
    }
    disposed = true;
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    if (osc) {
      try {
        osc.stop();
      } catch {}
      try {
        osc.disconnect();
      } catch {}
      osc = null;
    }
    if (toneGain) {
      try {
        toneGain.disconnect();
      } catch {}
      toneGain = null;
    }
    if (noiseSource) {
      try {
        noiseSource.stop();
      } catch {}
      try {
        noiseSource.disconnect();
      } catch {}
      noiseSource = null;
    }
    if (noiseGain) {
      try {
        noiseGain.disconnect();
      } catch {}
      noiseGain = null;
    }
    if (ctx) {
      const closing = ctx;
      ctx = null;
      closing.close().catch(() => {});
    }
  };

  try {
    ctx = new AudioCtor();
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime + 0.02;
    osc = ctx.createOscillator();
    toneGain = ctx.createGain();
    osc.type = "sine";

    let totalSec = 0;
    for (let i = 0; i < schedule.length; i += 1) {
      const seg = schedule[i];
      if (!seg) {
        continue;
      }
      const safeStart = clampFinite(seg.startSec, 0, 30, 0);
      const safeDur = clampFinite(seg.durationSec, 0.005, 10, 0.03);
      const safeFreq = clampFinite(seg.frequencyHz, 100, 12000, 1500);
      const safeGain = clampFinite(seg.gain, 0.0001, 0.5, 0.12);
      const start = now + safeStart;
      osc.frequency.setValueAtTime(safeFreq, start);
      toneGain.gain.setValueAtTime(safeGain, start);
      totalSec = Math.max(totalSec, safeStart + safeDur);
    }
    toneGain.gain.setValueAtTime(0.0001, now + totalSec);

    osc.connect(toneGain);
    toneGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + totalSec + 0.02);

    const clampedNoise = clampFinite(noiseLevel, 0, 1, 0);
    if (clampedNoise > 0.02) {
      const sampleCount = Math.max(
        256,
        Math.floor(ctx.sampleRate * (totalSec + 0.05))
      );
      const noiseBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const channel = noiseBuffer.getChannelData(0);
      const rand = createPrng(
        hashSeed("sstv-static", Math.round(clampedNoise * 1000), sampleCount)
      );
      for (let i = 0; i < sampleCount; i += 1) {
        channel[i] = (rand() * 2 - 1) * 0.25;
      }
      noiseSource = ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(clampedNoise * 0.14, now);
      noiseGain.gain.setValueAtTime(0.0001, now + totalSec);
      noiseSource.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noiseSource.start(now);
      noiseSource.stop(now + totalSec + 0.02);
    }

    timerId = window.setTimeout(() => {
      cleanup();
      onComplete?.();
    }, Math.ceil((totalSec + 0.08) * 1000));
  } catch {
    cleanup();
    onComplete?.();
    return () => {};
  }

  return cleanup;
}

export const NUMBERS_STATION_PRESETS: readonly NumbersStationPreset[] = [
  {
    id: "uvb-76",
    name: "UVB-76 Obsidian Relay",
    frequencyLabel: "4625 kHz USB",
    callsign: "MDZhB",
    groups: "74 291  08 415  99 104  31 772",
    cipherText: "VIZPKPHU CHBSA UVYAO",
    hint: "Carrier buzzer drops 7 semitones before voice group.",
    expectedShift: 7,
    expectedPlaintext: "OBSIDIAN VAULT NORTH",
  },
  {
    id: "station-09",
    name: "Station 09 — Ciphered Bearing",
    frequencyLabel: "6840 kHz AM",
    callsign: "LINCOLN-09",
    groups: "09 09 09  44 130  13 130  88 002",
    cipherText: "ORNEVAT GJB SBHE MREB",
    hint: "Symmetric half-alphabet reflection on bearing vector.",
    expectedShift: 13,
    expectedPlaintext: "BEARING TWO FOUR ZERO",
  },
  {
    id: "phantom-weather",
    name: "Phantom Weather Telemetry",
    frequencyLabel: "9120 kHz LSB",
    callsign: "X-RAY-METEO",
    groups: "50 505  18 320  05 911  64 005",
    cipherText: "XNLSFQ QTHPJI FY IFBS",
    hint: "Five chime pulses precede dawn synoptic report.",
    expectedShift: 5,
    expectedPlaintext: "SIGNAL LOCKED AT DAWN",
  },
];

export const FRAME_CLUE_PRESETS: readonly FrameClueEntry[] = Array.from(
  { length: 24 },
  (_, index) => {
    const frameNumber = index + 1;
    const ms = index * 42;
    const secStr = String(Math.floor(ms / 1000)).padStart(2, "0");
    const msStr = String(ms % 1000).padStart(3, "0");
    const isAnomaly = frameNumber === 14;
    return {
      frameNumber,
      timecode: `00:00:${secStr}.${msStr}`,
      signalDb: isAnomaly ? -12 : -48 + ((frameNumber * 7) % 14),
      carrierLabel: isAnomaly
        ? "ANOMALY SPIKE"
        : `SYNC FRAME ${String(frameNumber).padStart(2, "0")}`,
      seed: 4100 + frameNumber * 97,
      isAnomaly,
      hiddenGlyph: isAnomaly ? "KEY:OBSIDIAN-7" : null,
      caption: isAnomaly
        ? "SINGLE-FRAME SUBLIMINAL INJECTION DETECTED (SHIFT +7)"
        : "Standard carrier sweep — nominal phase alignment.",
    };
  }
);

export const DEFAULT_ARG_SUBTITLE_VTT = [
  "WEBVTT",
  "",
  "00:00:00.000 --> 00:00:00.520",
  "Relay station four-six-two-five standing by on narrowband.",
  "",
  "00:00:00.540 --> 00:00:00.660",
  "[KEY:OBSIDIAN-7] SHIFT:+7 VERIFY FRAME 14",
  "",
  "00:00:00.700 --> 00:00:01.000",
  "Carrier lock restored. End of transmission window.",
].join("\n");

export const SAMPLE_ARG_SUBTITLE_SRT = [
  "1",
  "00:00:00,000 --> 00:00:00,500",
  "Shortwave telemetry stream initialized.",
  "",
  "2",
  "00:00:00,546 --> 00:00:00,666",
  "CIPHER: VIZPKPHU CHBSA UVYAO",
  "",
  "3",
  "00:00:00,720 --> 00:00:01,000",
  "Awaiting operator confirmation.",
].join("\n");

function parseTimestampMs(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  const parts = cleaned.split(":");
  if (parts.length !== 2 && parts.length !== 3) {
    return null;
  }

  let hours = 0;
  let minutes = 0;
  let secPart = "";

  if (parts.length === 3) {
    hours = Number(parts[0]);
    minutes = Number(parts[1]);
    secPart = parts[2] ?? "";
  } else {
    minutes = Number(parts[0]);
    secPart = parts[1] ?? "";
  }

  const seconds = Number(secPart);
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    !Number.isFinite(seconds) ||
    hours < 0 ||
    minutes < 0 ||
    seconds < 0
  ) {
    return null;
  }

  return Math.round(((hours * 60 + minutes) * 60 + seconds) * 1000);
}

function detectHiddenSubtitleTag(text: string, isFlashCue: boolean): string | null {
  const hasZeroWidth = /[\u200B-\u200D\uFEFF]/.test(text);
  const hasCipherHint =
    /\[(?:KEY|CIPHER|CLUE|HIDDEN)[^\]]*\]|\b(?:CIPHER|SHIFT|KEY|BASE64|HEX|MORSE|DTMF)\s*:/i.test(
      text
    );

  if (hasZeroWidth && isFlashCue) {
    return "FLASH + ZERO-WIDTH";
  }
  if (hasZeroWidth) {
    return "ZERO-WIDTH PAYLOAD";
  }
  if (isFlashCue && hasCipherHint) {
    return "FLASH + CIPHER HINT";
  }
  if (isFlashCue) {
    return "FLASH <=250ms";
  }
  if (hasCipherHint) {
    return "CIPHER HINT";
  }
  return null;
}

export function parseSubtitleCues(raw: string): SubtitleCue[] {
  const bounded =
    raw.length > SUBTITLE_MAX_CHARS ? raw.slice(0, SUBTITLE_MAX_CHARS) : raw;
  const normalized = bounded.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  for (let b = 0; b < blocks.length && cues.length < SUBTITLE_MAX_CUES; b += 1) {
    const block = blocks[b];
    if (!block) {
      continue;
    }
    const lines = block
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    if (lines.length === 0) {
      continue;
    }
    const firstLine = lines[0] ?? "";
    if (
      firstLine.startsWith("WEBVTT") ||
      firstLine.startsWith("NOTE") ||
      firstLine.startsWith("STYLE") ||
      firstLine.startsWith("REGION")
    ) {
      continue;
    }

    let timingLineIdx = -1;
    for (let i = 0; i < lines.length; i += 1) {
      const candidate = lines[i] ?? "";
      if (candidate.includes("-->")) {
        timingLineIdx = i;
        break;
      }
    }
    if (timingLineIdx === -1) {
      continue;
    }

    const timingLine = lines[timingLineIdx] ?? "";
    const arrowParts = timingLine.split("-->");
    if (arrowParts.length < 2) {
      continue;
    }
    const startRaw = (arrowParts[0] ?? "").trim();
    const endSegment = (arrowParts[1] ?? "").trim().split(/\s+/)[0] ?? "";
    const startMs = parseTimestampMs(startRaw);
    const endMs = parseTimestampMs(endSegment);
    if (startMs === null || endMs === null || endMs < startMs) {
      continue;
    }

    const textLines = lines.slice(timingLineIdx + 1);
    const text = textLines.join("\n").trim();
    if (text.length === 0) {
      continue;
    }

    const durationMs = endMs - startMs;
    const isFlashCue = durationMs <= FLASH_CUE_THRESHOLD_MS;
    const hiddenTag = detectHiddenSubtitleTag(text, isFlashCue);

    cues.push({
      index: cues.length + 1,
      startMs,
      endMs,
      durationMs,
      text,
      hiddenTag,
      isFlashCue,
    });
  }

  return cues;
}

export function playDtmfTone(
  lowHz: number,
  highHz: number,
  durationMs = 180,
  sharedContext?: AudioContext | null,
  onFinished?: () => void
): () => void {
  if (typeof window === "undefined") {
    onFinished?.();
    return () => {};
  }
  const safeLow = clampFinite(lowHz, 100, 4000, 0);
  const safeHigh = clampFinite(highHz, 100, 6000, 0);
  if (safeLow <= 0 || safeHigh <= 0) {
    onFinished?.();
    return () => {};
  }

  let ownedContext = false;
  let ctx: AudioContext | null =
    sharedContext && sharedContext.state !== "closed" ? sharedContext : null;
  if (!ctx) {
    const AudioCtor = window.AudioContext;
    if (!AudioCtor) {
      onFinished?.();
      return () => {};
    }
    try {
      ctx = new AudioCtor();
      ownedContext = true;
    } catch {
      onFinished?.();
      return () => {};
    }
  }

  let oscLow: OscillatorNode | null = null;
  let oscHigh: OscillatorNode | null = null;
  let masterGain: GainNode | null = null;
  let timerId: number | null = null;
  let disposed = false;

  const cleanup = () => {
    if (disposed) {
      return;
    }
    disposed = true;
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    if (oscLow) {
      try {
        oscLow.stop();
      } catch {}
      try {
        oscLow.disconnect();
      } catch {}
      oscLow = null;
    }
    if (oscHigh) {
      try {
        oscHigh.stop();
      } catch {}
      try {
        oscHigh.disconnect();
      } catch {}
      oscHigh = null;
    }
    if (masterGain) {
      try {
        masterGain.disconnect();
      } catch {}
      masterGain = null;
    }
    if (ownedContext && ctx) {
      const closing = ctx;
      ctx = null;
      closing.close().catch(() => {});
    }
  };

  try {
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const safeDurationSec = clampFinite(durationMs, 50, 1500, 180) / 1000;
    const now = ctx.currentTime;
    const end = now + safeDurationSec;

    oscLow = ctx.createOscillator();
    oscHigh = ctx.createOscillator();
    masterGain = ctx.createGain();

    oscLow.type = "sine";
    oscHigh.type = "sine";
    oscLow.frequency.setValueAtTime(safeLow, now);
    oscHigh.frequency.setValueAtTime(safeHigh, now);

    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.exponentialRampToValueAtTime(0.18, now + 0.008);
    masterGain.gain.setValueAtTime(0.18, Math.max(now + 0.01, end - 0.014));
    masterGain.gain.exponentialRampToValueAtTime(0.0001, end);

    oscLow.connect(masterGain);
    oscHigh.connect(masterGain);
    masterGain.connect(ctx.destination);

    oscLow.start(now);
    oscHigh.start(now);
    oscLow.stop(end + 0.01);
    oscHigh.stop(end + 0.01);

    timerId = window.setTimeout(() => {
      cleanup();
      onFinished?.();
    }, Math.ceil((safeDurationSec + 0.05) * 1000));
  } catch {
    cleanup();
    onFinished?.();
    return () => {};
  }

  return cleanup;
}
