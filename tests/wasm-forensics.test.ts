import { describe, expect, it } from "vitest";
import { getServerEngine } from "@/lib/wasm-server";

function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function asciiBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function u16Be(value: number): Uint8Array {
  return new Uint8Array([(value >> 8) & 0xff, value & 0xff]);
}

function u32Be(value: number): Uint8Array {
  return new Uint8Array([
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ]);
}

function buildPngChunk(type: string, data: Uint8Array): Uint8Array {
  return concatBytes([
    u32Be(data.length),
    asciiBytes(type),
    data,
    new Uint8Array(4),
  ]);
}

describe("eincryptor-core WASM forensics and logic puzzles", () => {
  const engine = getServerEngine();

  it("encodes and decodes zero-width Unicode payloads across cover texts and raw streams", () => {
    const encoded = engine.zeroWidthEncode("Obsidian Dispatch", "KEY-2026");
    expect(encoded.ok).toBe(true);
    if (encoded.ok) {
      expect(encoded.value.startsWith("O")).toBe(true);
      expect(encoded.value.endsWith("bsidian Dispatch")).toBe(true);
      expect(engine.zeroWidthDecode(encoded.value)).toEqual({
        ok: true,
        value: "KEY-2026",
      });
    }

    const emptyCover = engine.zeroWidthEncode("", "ᚱᚢᚾᛖ");
    expect(emptyCover.ok).toBe(true);
    if (emptyCover.ok) {
      expect(engine.zeroWidthDecode(emptyCover.value)).toEqual({
        ok: true,
        value: "ᚱᚢᚾᛖ",
      });
    }

    const rawLetterA =
      "visible\u200B\u200C\u200B\u200B\u200B\u200B\u200B\u200Ctext";
    expect(engine.zeroWidthDecode(rawLetterA)).toEqual({
      ok: true,
      value: "A",
    });

    expect(engine.zeroWidthEncode("cover", "").ok).toBe(false);
    expect(engine.zeroWidthEncode("cover", "a".repeat(256)).ok).toBe(true);
    expect(engine.zeroWidthEncode("cover", "a".repeat(257)).ok).toBe(false);
    expect(engine.zeroWidthDecode("no hidden bits here").ok).toBe(false);
    expect(engine.zeroWidthDecode("\u200D\u200B\u200C\u200D").ok).toBe(false);
  });

  it("inspects PNG metadata chunks and detects trailing bytes after IEND", () => {
    const pngSignature = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    const ihdrData = concatBytes([
      u32Be(640),
      u32Be(480),
      new Uint8Array([8, 2, 0, 0, 0]),
    ]);
    const textData = concatBytes([
      asciiBytes("Comment"),
      new Uint8Array([0]),
      asciiBytes("Check vault 9"),
    ]);
    const itxtData = concatBytes([
      asciiBytes("Hint"),
      new Uint8Array([0, 0, 0]),
      asciiBytes("en"),
      new Uint8Array([0]),
      asciiBytes("Hint"),
      new Uint8Array([0]),
      asciiBytes("Look past IEND"),
    ]);
    const timeData = concatBytes([
      u16Be(2026),
      new Uint8Array([12, 29, 10, 15, 30]),
    ]);
    const pngBytes = concatBytes([
      pngSignature,
      buildPngChunk("IHDR", ihdrData),
      buildPngChunk("tEXt", textData),
      buildPngChunk("iTXt", itxtData),
      buildPngChunk("tIME", timeData),
      buildPngChunk("IEND", new Uint8Array(0)),
      new Uint8Array([0x00, 0xff]),
      asciiBytes("FLAG{AFTER_IEND}"),
    ]);

    const res = engine.inspectFileMetadata(pngBytes);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.format).toBe("png");
      expect(res.value.width).toBe(640);
      expect(res.value.height).toBe(480);
      expect(res.value.chunks).toEqual(["IHDR", "tEXt", "iTXt", "tIME", "IEND"]);
      expect(res.value.trailing_bytes).toBe(18);
      expect(res.value.trailing_preview).toContain("FLAG{AFTER_IEND}");
      expect(
        res.value.entries.some(
          (entry) =>
            entry.source === "IHDR" &&
            entry.key === "bit_depth" &&
            entry.value === "8"
        )
      ).toBe(true);
      expect(
        res.value.entries.some(
          (entry) =>
            entry.source === "tEXt" &&
            entry.key === "Comment" &&
            entry.value === "Check vault 9"
        )
      ).toBe(true);
      expect(
        res.value.entries.some(
          (entry) =>
            entry.source === "iTXt" &&
            entry.key === "Hint" &&
            entry.value === "Look past IEND"
        )
      ).toBe(true);
      expect(
        res.value.entries.some(
          (entry) =>
            entry.source === "tIME" && entry.value === "2026-12-29T10:15:30Z"
        )
      ).toBe(true);
      expect(res.value.warnings.length).toBeGreaterThan(0);
    }
  });

  it("inspects JPEG COM, APP1 strings with 32-item cap, and trailing bytes after EOI", () => {
    const comPayload = asciiBytes("Agent note 007");
    const app1Parts: Uint8Array[] = [];
    for (let i = 1; i <= 40; i += 1) {
      app1Parts.push(asciiBytes(`EXIF_ITEM_${String(i).padStart(2, "0")}`));
      app1Parts.push(new Uint8Array([0]));
    }
    const app1Payload = concatBytes(app1Parts);
    const sof0Payload = concatBytes([
      new Uint8Array([8]),
      u16Be(120),
      u16Be(240),
      new Uint8Array([3]),
    ]);
    const sosPayload = new Uint8Array([1, 1, 0, 0, 63, 0]);

    const jpegBytes = concatBytes([
      new Uint8Array([0xff, 0xd8]),
      new Uint8Array([0xff, 0xc0]),
      u16Be(sof0Payload.length + 2),
      sof0Payload,
      new Uint8Array([0xff, 0xfe]),
      u16Be(comPayload.length + 2),
      comPayload,
      new Uint8Array([0xff, 0xe1]),
      u16Be(app1Payload.length + 2),
      app1Payload,
      new Uint8Array([0xff, 0xda]),
      u16Be(sosPayload.length + 2),
      sosPayload,
      new Uint8Array([0x12, 0xff, 0x00, 0x34]),
      new Uint8Array([0xff, 0xd9]),
      asciiBytes("TAIL_CLUE_JPEG"),
    ]);

    const res = engine.inspectFileMetadata(jpegBytes);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.format).toBe("jpeg");
      expect(res.value.width).toBe(240);
      expect(res.value.height).toBe(120);
      expect(
        res.value.entries.some(
          (entry) =>
            entry.source === "COM" && entry.value === "Agent note 007"
        )
      ).toBe(true);
      const app1Entries = res.value.entries.filter(
        (entry) => entry.source === "APP1"
      );
      expect(app1Entries.length).toBe(32);
      expect(res.value.trailing_bytes).toBe(14);
      expect(res.value.trailing_preview).toBe("TAIL_CLUE_JPEG");
    }
  });

  it("inspects HTML comments, meta hints, and embedded zero-width payloads", () => {
    const coverWithSecret = engine.zeroWidthEncode("Dossier", "CIPHER-X");
    expect(coverWithSecret.ok).toBe(true);
    if (!coverWithSecret.ok) {
      return;
    }

    const html = [
      "<!DOCTYPE html><html><head>",
      '<meta name="cipher" content="vigenere">',
      "<meta content='omega' name='key-hint'>",
      "</head><body>",
      "<!-- hidden corridor -->",
      `<p>${coverWithSecret.value}</p>`,
      "</body></html>",
    ].join("");

    const res = engine.inspectFileMetadata(asciiBytes(html));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.format).toBe("html");
      expect(res.value.zero_width_secret).toBe("CIPHER-X");
      expect(
        res.value.entries.some(
          (entry) =>
            entry.source === "html-comment" &&
            entry.value === "hidden corridor"
        )
      ).toBe(true);
      expect(
        res.value.entries.some(
          (entry) =>
            entry.source === "html-meta" &&
            entry.key === "cipher" &&
            entry.value === "vigenere"
        )
      ).toBe(true);
      expect(
        res.value.entries.some(
          (entry) =>
            entry.source === "html-meta" &&
            entry.key === "key-hint" &&
            entry.value === "omega"
        )
      ).toBe(true);
    }
  });

  it("maps ITU-T Q.23 DTMF tones and decodes frequency pairs with tolerance", () => {
    expect(engine.dtmfFrequencies("1")).toEqual({
      ok: true,
      value: { symbol: "1", low_hz: 697, high_hz: 1209 },
    });
    expect(engine.dtmfFrequencies("d")).toEqual({
      ok: true,
      value: { symbol: "D", low_hz: 941, high_hz: 1633 },
    });
    expect(engine.dtmfFrequencies("*")).toEqual({
      ok: true,
      value: { symbol: "*", low_hz: 941, high_hz: 1209 },
    });
    expect(engine.dtmfFrequencies("#")).toEqual({
      ok: true,
      value: { symbol: "#", low_hz: 941, high_hz: 1477 },
    });
    expect(engine.dtmfFrequencies("Z").ok).toBe(false);
    expect(engine.dtmfFrequencies("12").ok).toBe(false);

    expect(
      engine.dtmfDecodePairs("697:1209, 770+1336 852:1477, 941+1336 697:1633")
    ).toEqual({
      ok: true,
      value: "1590A",
    });
    expect(engine.dtmfDecodePairs("722:1184 966+1608")).toEqual({
      ok: true,
      value: "1D",
    });
    expect(engine.dtmfDecodePairs("723:1209").ok).toBe(false);
    expect(engine.dtmfDecodePairs("697:1183").ok).toBe(false);
    expect(engine.dtmfDecodePairs("").ok).toBe(false);
  });

  it("verifies nonograms and enforces bounds and binary cell rules", () => {
    const solved = engine.verifyNonogram(
      [
        [1, 1, 0, 1],
        [0, 1, 1, 0],
        [0, 0, 0, 0],
      ],
      [[2, 1], [2], []],
      [[1], [2], [1], [1]]
    );
    expect(solved).toEqual({
      ok: true,
      value: {
        solved: true,
        row_matches: [true, true, true],
        col_matches: [true, true, true, true],
      },
    });

    const partial = engine.verifyNonogram(
      [
        [1, 0, 0, 1],
        [0, 1, 1, 0],
      ],
      [[2, 1], [2]],
      [[1], [2], [1], [1]]
    );
    expect(partial).toEqual({
      ok: true,
      value: {
        solved: false,
        row_matches: [false, true],
        col_matches: [true, false, true, true],
      },
    });

    expect(engine.verifyNonogram([[2]], [[1]], [[1]]).ok).toBe(false);
    expect(engine.verifyNonogram([[1.5]], [[1]], [[1]]).ok).toBe(false);
    expect(engine.verifyNonogram([[1], [1, 0]], [[1], [1]], [[1]]).ok).toBe(
      false
    );
  });

  it("verifies 4x4, 6x6, and 9x9 Sudoku boards and blocks u8 wraparound", () => {
    const board4 = [
      [1, 2, 3, 4],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1],
    ];
    expect(engine.verifySudoku(board4, 2, 2)).toEqual({
      ok: true,
      value: {
        solved: true,
        filled_count: 16,
        total_cells: 16,
        conflicts: [],
      },
    });

    const board6 = [
      [1, 2, 3, 4, 5, 6],
      [4, 5, 6, 1, 2, 3],
      [2, 3, 1, 5, 6, 4],
      [5, 6, 4, 2, 3, 1],
      [3, 1, 2, 6, 4, 5],
      [6, 4, 5, 3, 1, 2],
    ];
    const res6 = engine.verifySudoku(board6, 2, 3);
    expect(res6.ok).toBe(true);
    if (res6.ok) {
      expect(res6.value.solved).toBe(true);
      expect(res6.value.total_cells).toBe(36);
    }

    const conflict4 = [
      [1, 2, 3, 4],
      [3, 1, 0, 2],
      [2, 0, 4, 3],
      [4, 3, 2, 1],
    ];
    const conflictRes = engine.verifySudoku(conflict4, 2, 2);
    expect(conflictRes.ok).toBe(true);
    if (conflictRes.ok) {
      expect(conflictRes.value.solved).toBe(false);
      expect(conflictRes.value.filled_count).toBe(14);
      expect(conflictRes.value.conflicts).toEqual([
        { row: 0, col: 0 },
        { row: 1, col: 1 },
      ]);
    }

    for (const [br, bc] of [
      [258, 258],
      [258, 2],
      [1, 1],
      [3, 2],
      [2.5, 2],
      [Number.NaN, 2],
    ] as const) {
      expect(engine.verifySudoku(board4, br, bc).ok).toBe(false);
    }
  });

  it("checks sliding puzzle parity for odd and even widths and guards u8 size", () => {
    expect(engine.checkSlidingPuzzle([1, 2, 3, 4, 5, 6, 7, 8, 0], 3)).toEqual({
      ok: true,
      value: {
        solvable: true,
        solved: true,
        inversions: 0,
        blank_row_from_bottom: 1,
      },
    });

    expect(engine.checkSlidingPuzzle([1, 2, 3, 4, 5, 6, 8, 7, 0], 3)).toEqual({
      ok: true,
      value: {
        solvable: false,
        solved: false,
        inversions: 1,
        blank_row_from_bottom: 1,
      },
    });

    expect(
      engine.checkSlidingPuzzle(
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 13, 14, 15, 12],
        4
      )
    ).toEqual({
      ok: true,
      value: {
        solvable: true,
        solved: false,
        inversions: 3,
        blank_row_from_bottom: 2,
      },
    });

    expect(
      engine.checkSlidingPuzzle(
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 14, 0],
        4
      )
    ).toEqual({
      ok: true,
      value: {
        solvable: false,
        solved: false,
        inversions: 1,
        blank_row_from_bottom: 1,
      },
    });

    for (const badSize of [0, 1, 6, -3, 259, 3.5, Number.NaN]) {
      expect(engine.checkSlidingPuzzle([1, 2, 3, 0], badSize).ok).toBe(false);
    }
    expect(engine.checkSlidingPuzzle([1, 1, 2, 0], 2).ok).toBe(false);
  });

  it("evaluates deterministic finite state machines and reports halts and limits", () => {
    const transitions = [
      { from: "S0", symbol: "0", to: "S1" },
      { from: "S1", symbol: "1", to: "S2" },
      { from: "S2", symbol: "0", to: "S0" },
    ];

    expect(
      engine.evaluateStateMachine(transitions, "S0", "S2", ["0", "1"])
    ).toEqual({
      ok: true,
      value: {
        accepted: true,
        final_state: "S2",
        trace: ["S0", "S1", "S2"],
        halted_at: null,
      },
    });

    expect(
      engine.evaluateStateMachine(transitions, "S0", "S2", ["0", "1", "1"])
    ).toEqual({
      ok: true,
      value: {
        accepted: false,
        final_state: "S2",
        trace: ["S0", "S1", "S2"],
        halted_at: 2,
      },
    });

    expect(
      engine.evaluateStateMachine(transitions, "S0", "S0", [])
    ).toEqual({
      ok: true,
      value: {
        accepted: true,
        final_state: "S0",
        trace: ["S0"],
        halted_at: null,
      },
    });

    const overLimitInputs = Array.from({ length: 65 }, () => "0");
    expect(
      engine.evaluateStateMachine(transitions, "S0", "S2", overLimitInputs).ok
    ).toBe(false);

    const overLimitTransitions = Array.from({ length: 257 }, (_, idx) => ({
      from: `S${idx}`,
      symbol: "0",
      to: "S0",
    }));
    expect(
      engine.evaluateStateMachine(overLimitTransitions, "S0", "S0", []).ok
    ).toBe(false);
    expect(engine.evaluateStateMachine(transitions, "", "S2", []).ok).toBe(
      false
    );
    expect(engine.evaluateStateMachine(transitions, "S0", "   ", []).ok).toBe(
      false
    );
  });

  it("handles adversarial PNG, JPEG, HTML, DTMF, and Nonogram edge cases safely", () => {
    const pngSignature = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);

    const overflowPng = concatBytes([
      pngSignature,
      u32Be(0xffffffff),
      asciiBytes("tEXt"),
      new Uint8Array(4),
    ]);
    const overflowRes = engine.inspectFileMetadata(overflowPng);
    expect(overflowRes.ok).toBe(true);
    if (overflowRes.ok) {
      expect(overflowRes.value.warnings.length).toBeGreaterThan(0);
    }

    const truncatedPng = concatBytes([
      pngSignature,
      new Uint8Array([0x00, 0x00, 0x00, 0x08, 0x49]),
    ]);
    const truncRes = engine.inspectFileMetadata(truncatedPng);
    expect(truncRes.ok).toBe(true);
    if (truncRes.ok) {
      expect(
        truncRes.value.warnings.some((warning) =>
          warning.includes("Truncated PNG chunk header")
        )
      ).toBe(true);
    }

    const idatChunk = buildPngChunk("IDAT", new Uint8Array(0));
    const floodParts: Uint8Array[] = [pngSignature];
    for (let i = 0; i < 4200; i += 1) {
      floodParts.push(idatChunk);
    }
    floodParts.push(buildPngChunk("IEND", new Uint8Array(0)));
    const floodPngRes = engine.inspectFileMetadata(concatBytes(floodParts));
    expect(floodPngRes.ok).toBe(true);
    if (floodPngRes.ok) {
      expect(floodPngRes.value.chunks.length).toBe(4096);
      expect(floodPngRes.value.warnings.length).toBeLessThanOrEqual(64);
      const chunkTruncWarnings = floodPngRes.value.warnings.filter((warning) =>
        warning.includes("Chunk listing truncated")
      );
      expect(chunkTruncWarnings.length).toBe(1);
    }

    const badLenJpeg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xfe, 0x00, 0x01, 0xff, 0xd9,
    ]);
    const badJpegRes = engine.inspectFileMetadata(badLenJpeg);
    expect(badJpegRes.ok).toBe(true);
    if (badJpegRes.ok) {
      expect(
        badJpegRes.value.warnings.some((warning) =>
          warning.includes("Invalid JPEG segment length")
        )
      ).toBe(true);
    }

    const jpegComParts: Uint8Array[] = [new Uint8Array([0xff, 0xd8])];
    for (let i = 0; i < 300; i += 1) {
      const payload = asciiBytes(`COM_${i}`);
      jpegComParts.push(
        new Uint8Array([0xff, 0xfe]),
        u16Be(payload.length + 2),
        payload
      );
    }
    jpegComParts.push(new Uint8Array([0xff, 0xd9]));
    const jpegFloodRes = engine.inspectFileMetadata(concatBytes(jpegComParts));
    expect(jpegFloodRes.ok).toBe(true);
    if (jpegFloodRes.ok) {
      expect(jpegFloodRes.value.entries.length).toBe(256);
      expect(jpegFloodRes.value.warnings.length).toBeLessThanOrEqual(64);
      const entryTruncWarnings = jpegFloodRes.value.warnings.filter((warning) =>
        warning.includes("Metadata entries truncated")
      );
      expect(entryTruncWarnings.length).toBe(1);
    }

    const utf8Html =
      '<!doctype html><html><head><meta name="clé" content="秘密 ᚱᚢᚾᛖ"></head><body><!-- 🦊 café secret --></body></html>';
    const utf8Res = engine.inspectFileMetadata(asciiBytes(utf8Html));
    expect(utf8Res.ok).toBe(true);
    if (utf8Res.ok) {
      expect(utf8Res.value.format).toBe("html");
      expect(
        utf8Res.value.entries.some(
          (entry) =>
            entry.source === "html-meta" &&
            entry.key === "clé" &&
            entry.value === "秘密 ᚱᚢᚾᛖ"
        )
      ).toBe(true);
      expect(
        utf8Res.value.entries.some(
          (entry) =>
            entry.source === "html-comment" &&
            entry.value === "🦊 café secret"
        )
      ).toBe(true);
    }

    const oversizedBuffer = new Uint8Array(16 * 1024 * 1024 + 1);
    expect(engine.inspectFileMetadata(oversizedBuffer).ok).toBe(false);

    const grid16 = Array.from({ length: 16 }, () =>
      Array.from({ length: 16 }, () => 0)
    );
    const clues16: number[][] = Array.from({ length: 16 }, () => []);
    expect(engine.verifyNonogram(grid16, clues16, clues16).ok).toBe(false);
    expect(engine.verifyNonogram([[1]], [[0, 1]], [[1]]).ok).toBe(false);

    expect(engine.dtmfDecodePairs("697 + 1209, 770 + 1336")).toEqual({
      ok: true,
      value: "15",
    });
    expect(engine.dtmfDecodePairs("697:+1209").ok).toBe(false);
    expect(engine.dtmfDecodePairs("+697:1209").ok).toBe(false);
    expect(engine.dtmfDecodePairs("-697:1209").ok).toBe(false);
  });
});
