export type ForensicChannel =
  | "rgb"
  | "red"
  | "green"
  | "blue"
  | "alpha"
  | "lsb-r"
  | "lsb-g"
  | "lsb-b"
  | "lsb-all";

export interface ImageFilterParams {
  readonly brightness: number;
  readonly contrast: number;
  readonly invert: boolean;
  readonly channel: ForensicChannel;
}

export interface PixelDiffResult {
  readonly diffRgba: Uint8ClampedArray;
  readonly changedPixels: number;
  readonly totalPixels: number;
  readonly changePercent: number;
}

export interface ForensicImagePair {
  readonly width: number;
  readonly height: number;
  readonly official: Uint8ClampedArray;
  readonly leaked: Uint8ClampedArray;
  readonly alterations: readonly string[];
}

export const DEFAULT_FILTER_PARAMS: ImageFilterParams = {
  brightness: 0,
  contrast: 0,
  invert: false,
  channel: "rgb",
};

const CRC32_TABLE: readonly number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table.push(c >>> 0);
  }
  return table;
})();

const BITMAP_FONT_5X7: Readonly<Record<string, readonly string[]>> = {
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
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
};

function clampNumber(
  value: number,
  min: number,
  max: number,
  fallback = min
): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

function clampByte(value: number): number {
  if (value <= 0) {
    return 0;
  }
  if (value >= 255) {
    return 255;
  }
  return Math.round(value);
}

function transformTone(
  value: number,
  brightnessOffset: number,
  contrast: number,
  invert: boolean
): number {
  let next = value;
  if (contrast > 0) {
    const gain = Math.pow(20, contrast / 100);
    next = value * gain;
  } else if (contrast < 0) {
    const compression = 1 + contrast / 100;
    next = 128 + (value - 128) * compression;
  }
  next += brightnessOffset;
  const clamped = clampByte(next);
  return invert ? 255 - clamped : clamped;
}

export function applyForensicFilter(
  source: Uint8ClampedArray,
  params: ImageFilterParams
): Uint8ClampedArray {
  const pixelCount = Math.floor(source.length / 4);
  const length = pixelCount * 4;
  const out = new Uint8ClampedArray(length);

  const brightness = clampNumber(params.brightness, -100, 100, 0);
  const contrast = clampNumber(params.contrast, -100, 100, 0);
  const brightnessOffset = brightness * 2.55;
  const { invert, channel } = params;

  for (let i = 0; i < length; i += 4) {
    const r = source[i] ?? 0;
    const g = source[i + 1] ?? 0;
    const b = source[i + 2] ?? 0;
    const a = source[i + 3] ?? 255;

    switch (channel) {
      case "rgb": {
        out[i] = transformTone(r, brightnessOffset, contrast, invert);
        out[i + 1] = transformTone(g, brightnessOffset, contrast, invert);
        out[i + 2] = transformTone(b, brightnessOffset, contrast, invert);
        out[i + 3] = a;
        break;
      }
      case "red": {
        const v = transformTone(r, brightnessOffset, contrast, invert);
        out[i] = v;
        out[i + 1] = v;
        out[i + 2] = v;
        out[i + 3] = 255;
        break;
      }
      case "green": {
        const v = transformTone(g, brightnessOffset, contrast, invert);
        out[i] = v;
        out[i + 1] = v;
        out[i + 2] = v;
        out[i + 3] = 255;
        break;
      }
      case "blue": {
        const v = transformTone(b, brightnessOffset, contrast, invert);
        out[i] = v;
        out[i + 1] = v;
        out[i + 2] = v;
        out[i + 3] = 255;
        break;
      }
      case "alpha": {
        const v = transformTone(a, brightnessOffset, contrast, invert);
        out[i] = v;
        out[i + 1] = v;
        out[i + 2] = v;
        out[i + 3] = 255;
        break;
      }
      case "lsb-r": {
        const rawBit = (r & 1) * 255;
        const v = invert ? 255 - rawBit : rawBit;
        out[i] = v;
        out[i + 1] = v;
        out[i + 2] = v;
        out[i + 3] = 255;
        break;
      }
      case "lsb-g": {
        const rawBit = (g & 1) * 255;
        const v = invert ? 255 - rawBit : rawBit;
        out[i] = v;
        out[i + 1] = v;
        out[i + 2] = v;
        out[i + 3] = 255;
        break;
      }
      case "lsb-b": {
        const rawBit = (b & 1) * 255;
        const v = invert ? 255 - rawBit : rawBit;
        out[i] = v;
        out[i + 1] = v;
        out[i + 2] = v;
        out[i + 3] = 255;
        break;
      }
      case "lsb-all": {
        const rb = (r & 1) * 255;
        const gb = (g & 1) * 255;
        const bb = (b & 1) * 255;
        out[i] = invert ? 255 - rb : rb;
        out[i + 1] = invert ? 255 - gb : gb;
        out[i + 2] = invert ? 255 - bb : bb;
        out[i + 3] = 255;
        break;
      }
      default: {
        const _exhaustive: never = channel;
        return _exhaustive;
      }
    }
  }

  return out;
}

export function computePixelDiff(
  official: Uint8ClampedArray,
  leaked: Uint8ClampedArray,
  threshold = 0
): PixelDiffResult {
  const safeThreshold = clampNumber(threshold, 0, 255, 0);
  const totalPixels = Math.floor(Math.min(official.length, leaked.length) / 4);
  const length = totalPixels * 4;
  const diffRgba = new Uint8ClampedArray(length);
  let changedPixels = 0;

  for (let i = 0; i < length; i += 4) {
    const oR = official[i] ?? 0;
    const oG = official[i + 1] ?? 0;
    const oB = official[i + 2] ?? 0;
    const oA = official[i + 3] ?? 255;

    const lR = leaked[i] ?? 0;
    const lG = leaked[i + 1] ?? 0;
    const lB = leaked[i + 2] ?? 0;
    const lA = leaked[i + 3] ?? 255;

    const maxDelta = Math.max(
      Math.abs(oR - lR),
      Math.abs(oG - lG),
      Math.abs(oB - lB),
      Math.abs(oA - lA)
    );

    if (maxDelta > safeThreshold) {
      changedPixels += 1;
      if (maxDelta >= 24) {
        diffRgba[i] = 255;
        diffRgba[i + 1] = 255;
        diffRgba[i + 2] = 255;
        diffRgba[i + 3] = 255;
      } else {
        diffRgba[i] = 74;
        diffRgba[i + 1] = 222;
        diffRgba[i + 2] = 128;
        diffRgba[i + 3] = 255;
      }
    } else {
      const luma = clampByte((0.299 * oR + 0.587 * oG + 0.114 * oB) * 0.22);
      diffRgba[i] = luma;
      diffRgba[i + 1] = luma;
      diffRgba[i + 2] = luma;
      diffRgba[i + 3] = 255;
    }
  }

  const changePercent =
    totalPixels === 0
      ? 0
      : Number(((changedPixels / totalPixels) * 100).toFixed(2));

  return {
    diffRgba,
    changedPixels,
    totalPixels,
    changePercent,
  };
}

function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i] ?? 0;
    const entry = CRC32_TABLE[(crc ^ byte) & 0xff] ?? 0;
    crc = (entry ^ (crc >>> 8)) >>> 0;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function computeAdler32(bytes: Uint8Array): number {
  const mod = 65521;
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    a = (a + (bytes[i] ?? 0)) % mod;
    b = (b + a) % mod;
  }
  return (((b << 16) | a) >>> 0);
}

function encodeU32Be(value: number): Uint8Array {
  return new Uint8Array([
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ]);
}

function encodeU16Be(value: number): Uint8Array {
  return new Uint8Array([(value >>> 8) & 0xff, value & 0xff]);
}

function encodeU16Le(value: number): Uint8Array {
  return new Uint8Array([value & 0xff, (value >>> 8) & 0xff]);
}

function concatUint8Arrays(parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function asciiToBytes(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) {
    out[i] = text.charCodeAt(i) & 0xff;
  }
  return out;
}

function buildValidPngChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = asciiToBytes(type);
  const crcInput = concatUint8Arrays([typeBytes, data]);
  const crc = computeCrc32(crcInput);
  return concatUint8Arrays([
    encodeU32Be(data.length),
    typeBytes,
    data,
    encodeU32Be(crc),
  ]);
}

function buildStoredZlibStream(rawBytes: Uint8Array): Uint8Array {
  const len = rawBytes.length;
  const nlen = (~len) & 0xffff;
  const adler = computeAdler32(rawBytes);
  return concatUint8Arrays([
    new Uint8Array([0x78, 0x01, 0x01]),
    encodeU16Le(len),
    encodeU16Le(nlen),
    rawBytes,
    encodeU32Be(adler),
  ]);
}

export function buildSampleForensicPng(): Uint8Array {
  const width = 16;
  const height = 16;
  const pngSignature = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);

  const ihdrData = concatUint8Arrays([
    encodeU32Be(width),
    encodeU32Be(height),
    new Uint8Array([8, 2, 0, 0, 0]),
  ]);

  const authorTextData = concatUint8Arrays([
    asciiToBytes("Author"),
    new Uint8Array([0]),
    asciiToBytes("ARCHIVIST-09"),
  ]);

  const caseNoteTextData = concatUint8Arrays([
    asciiToBytes("CaseNote"),
    new Uint8Array([0]),
    asciiToBytes("CHECK-TRAILING-BYTES"),
  ]);

  const timeData = concatUint8Arrays([
    encodeU16Be(2026),
    new Uint8Array([12, 29, 4, 48, 0]),
  ]);

  const stride = 1 + width * 3;
  const rawScanlines = new Uint8Array(stride * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * stride;
    rawScanlines[rowStart] = 0;
    for (let x = 0; x < width; x += 1) {
      const px = rowStart + 1 + x * 3;
      const border = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      const accent = x === y || x + y === width - 1;
      const shade = border ? 42 : accent ? 220 : 10;
      rawScanlines[px] = shade;
      rawScanlines[px + 1] = shade;
      rawScanlines[px + 2] = shade;
    }
  }

  const idatPayload = buildStoredZlibStream(rawScanlines);
  const trailingPayload = asciiToBytes(
    ["/", "/EOC:OBSIDIAN-KEY-77"].join("")
  );

  return concatUint8Arrays([
    pngSignature,
    buildValidPngChunk("IHDR", ihdrData),
    buildValidPngChunk("tEXt", authorTextData),
    buildValidPngChunk("tEXt", caseNoteTextData),
    buildValidPngChunk("tIME", timeData),
    buildValidPngChunk("IDAT", idatPayload),
    buildValidPngChunk("IEND", new Uint8Array(0)),
    trailingPayload,
  ]);
}

function setPixel(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a = 255
): void {
  if (x < 0 || y < 0 || x >= width || y >= height) {
    return;
  }
  const idx = (y * width + x) * 4;
  buffer[idx] = r;
  buffer[idx + 1] = g;
  buffer[idx + 2] = b;
  buffer[idx + 3] = a;
}

function fillRect(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  x0: number,
  y0: number,
  rectW: number,
  rectH: number,
  r: number,
  g: number,
  b: number
): void {
  for (let dy = 0; dy < rectH; dy += 1) {
    for (let dx = 0; dx < rectW; dx += 1) {
      setPixel(buffer, width, height, x0 + dx, y0 + dy, r, g, b, 255);
    }
  }
}

function drawBitmapText(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  text: string,
  startX: number,
  startY: number,
  scale: number,
  r: number,
  g: number,
  b: number
): void {
  const upper = text.toUpperCase();
  let cursorX = startX;
  for (let c = 0; c < upper.length; c += 1) {
    const ch = upper.charAt(c);
    const glyph = BITMAP_FONT_5X7[ch] ?? BITMAP_FONT_5X7[" "];
    if (glyph) {
      for (let row = 0; row < glyph.length; row += 1) {
        const pattern = glyph[row] ?? "";
        for (let col = 0; col < pattern.length; col += 1) {
          if (pattern.charAt(col) === "1") {
            fillRect(
              buffer,
              width,
              height,
              cursorX + col * scale,
              startY + row * scale,
              scale,
              scale,
              r,
              g,
              b
            );
          }
        }
      }
    }
    cursorX += 6 * scale;
  }
}

function drawDossierBase(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  timestampLabel: string
): void {
  fillRect(buffer, width, height, 0, 0, width, height, 4, 4, 4);

  fillRect(buffer, width, height, 2, 2, width - 4, 1, 56, 56, 56);
  fillRect(buffer, width, height, 2, height - 3, width - 4, 1, 56, 56, 56);
  fillRect(buffer, width, height, 2, 2, 1, height - 4, 56, 56, 56);
  fillRect(buffer, width, height, width - 3, 2, 1, height - 4, 56, 56, 56);

  fillRect(buffer, width, height, 8, 8, width - 16, 22, 18, 18, 18);
  drawBitmapText(buffer, width, height, "OBSIDIAN DOSSIER 09", 16, 15, 1, 232, 232, 232);

  fillRect(buffer, width, height, 14, 38, 28, 28, 14, 14, 14);
  for (let i = 0; i < 24; i += 4) {
    fillRect(buffer, width, height, 16 + i, 40, 2, 24, 34, 34, 34);
  }
  drawBitmapText(buffer, width, height, "CLASS: ARCHIVE", 52, 42, 1, 164, 164, 164);
  drawBitmapText(buffer, width, height, "STATUS: SEALED", 52, 54, 1, 118, 118, 118);

  fillRect(buffer, width, height, 10, 72, width - 20, 1, 28, 28, 28);

  fillRect(buffer, width, height, 10, 76, width - 20, 28, 4, 4, 4);

  fillRect(buffer, width, height, 10, height - 24, width - 20, 16, 14, 14, 14);
  drawBitmapText(buffer, width, height, timestampLabel, 16, height - 19, 1, 196, 196, 196);

  for (let i = 0; i < buffer.length; i += 4) {
    const r = buffer[i] ?? 0;
    buffer[i] = r & 0xfe;
  }
}

export function renderOfficialVsLeakedPair(
  width = 240,
  height = 140
): ForensicImagePair {
  const safeWidth = Math.floor(clampNumber(width, 64, 1024, 240));
  const safeHeight = Math.floor(clampNumber(height, 64, 1024, 140));
  const byteLength = safeWidth * safeHeight * 4;

  const official = new Uint8ClampedArray(byteLength);
  const leaked = new Uint8ClampedArray(byteLength);

  drawDossierBase(official, safeWidth, safeHeight, "REV 2026.12.29 ID:042");
  drawDossierBase(leaked, safeWidth, safeHeight, "REV 2026.12.24 ID:042");

  drawBitmapText(
    leaked,
    safeWidth,
    safeHeight,
    "KEY:UMBRA-09",
    Math.max(16, Math.floor((safeWidth - 12 * 12) / 2)),
    83,
    2,
    7,
    7,
    7
  );

  const stripeStartY = Math.max(4, safeHeight - 34);
  const stripeEndY = Math.min(safeHeight - 26, stripeStartY + 7);
  for (let y = stripeStartY; y < stripeEndY; y += 1) {
    for (let x = 14; x < safeWidth - 14; x += 1) {
      const bitBlock = Math.floor((x - 14) / 6) % 2 === 0;
      const idx = (y * safeWidth + x) * 4;
      const existingR = leaked[idx] ?? 0;
      leaked[idx] = bitBlock ? (existingR | 1) : (existingR & 0xfe);
    }
  }

  return {
    width: safeWidth,
    height: safeHeight,
    official,
    leaked,
    alterations: [
      "Contrast-hidden dark-on-dark phrase 'KEY:UMBRA-09' (#070707 on #040404) in the center band.",
      "Tampered timestamp digit in the footer ('2026.12.29' changed to '2026.12.24').",
      "Red-channel LSB marker stripe embedded across rows above the footer bar.",
    ],
  };
}
