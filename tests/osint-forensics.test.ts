import { describe, expect, it } from "vitest";
import {
  OSINT_HTML_EVIDENCE,
  OSINT_HUNT_OBJECTIVES,
  resolveVirtualPath,
  runVirtualCommand,
  verifyHuntObjective,
} from "@/data/osint-cases";
import {
  DEFAULT_FILTER_PARAMS,
  applyForensicFilter,
  buildSampleForensicPng,
  computePixelDiff,
  renderOfficialVsLeakedPair,
} from "@/lib/image-forensics";
import { getServerEngine } from "@/lib/wasm-server";

describe("OSINT & Image Forensics Lab", () => {
  const engine = getServerEngine();

  it("builds a valid sample PNG that Rust/WASM parses with tEXt chunks and trailing payload", () => {
    const pngBytes = buildSampleForensicPng();
    const res = engine.inspectFileMetadata(pngBytes);

    expect(res.ok).toBe(true);
    if (!res.ok) {
      return;
    }

    expect(res.value.format).toBe("png");
    expect(res.value.width).toBe(16);
    expect(res.value.height).toBe(16);
    expect(res.value.chunks).toEqual([
      "IHDR",
      "tEXt",
      "tEXt",
      "tIME",
      "IDAT",
      "IEND",
    ]);
    expect(
      res.value.entries.some(
        (entry) =>
          entry.source === "tEXt" &&
          entry.key === "Author" &&
          entry.value === "ARCHIVIST-09"
      )
    ).toBe(true);
    expect(
      res.value.entries.some(
        (entry) =>
          entry.source === "tEXt" &&
          entry.key === "CaseNote" &&
          entry.value === "CHECK-TRAILING-BYTES"
      )
    ).toBe(true);
    expect(res.value.trailing_bytes).toBeGreaterThan(0);
    expect(res.value.trailing_preview).toContain("OBSIDIAN-KEY-77");
  });

  it("extracts HTML comments, revision-author meta, and zero-width secret from archived HTML evidence", () => {
    const htmlBytes = new TextEncoder().encode(OSINT_HTML_EVIDENCE.rawHtml);
    const res = engine.inspectFileMetadata(htmlBytes);

    expect(res.ok).toBe(true);
    if (!res.ok) {
      return;
    }

    expect(res.value.format).toBe("html");
    expect(
      res.value.entries.some(
        (entry) =>
          entry.source === "html-comment" &&
          entry.value === OSINT_HTML_EVIDENCE.expectedComment
      )
    ).toBe(true);
    expect(
      res.value.entries.some(
        (entry) =>
          entry.source === "html-meta" &&
          entry.key === "revision-author" &&
          entry.value === OSINT_HTML_EVIDENCE.expectedAuthorMeta
      )
    ).toBe(true);
    expect(res.value.zero_width_secret).toBe(
      OSINT_HTML_EVIDENCE.expectedZeroWidthSecret
    );
    expect(OSINT_HTML_EVIDENCE.revisions.length).toBe(3);
  });

  it("applies invert, contrast boost, channel isolation, and LSB bit-plane filters deterministically", () => {
    const sample = new Uint8ClampedArray([
      4, 4, 4, 255,
      7, 7, 7, 255,
      10, 11, 12, 200,
    ]);

    const identity = applyForensicFilter(sample, DEFAULT_FILTER_PARAMS);
    expect(Array.from(identity)).toEqual(Array.from(sample));

    const inverted = applyForensicFilter(sample, {
      ...DEFAULT_FILTER_PARAMS,
      invert: true,
    });
    expect(inverted[0]).toBe(251);
    expect(inverted[1]).toBe(251);
    expect(inverted[2]).toBe(251);
    expect(inverted[3]).toBe(255);
    expect(inverted[11]).toBe(200);

    const boosted = applyForensicFilter(sample, {
      ...DEFAULT_FILTER_PARAMS,
      contrast: 100,
    });
    const originalDelta = (sample[4] ?? 0) - (sample[0] ?? 0);
    const boostedDelta = (boosted[4] ?? 0) - (boosted[0] ?? 0);
    expect(boostedDelta).toBeGreaterThan(originalDelta * 10);

    const lsbR = applyForensicFilter(sample, {
      ...DEFAULT_FILTER_PARAMS,
      channel: "lsb-r",
    });
    expect(lsbR[0]).toBe(0);
    expect(lsbR[4]).toBe(255);
    expect(lsbR[8]).toBe(0);

    const lsbAll = applyForensicFilter(sample, {
      ...DEFAULT_FILTER_PARAMS,
      channel: "lsb-all",
    });
    expect(lsbAll[8]).toBe(0);
    expect(lsbAll[9]).toBe(255);
    expect(lsbAll[10]).toBe(0);
    expect(lsbAll[11]).toBe(255);

    const nanFiltered = applyForensicFilter(sample, {
      brightness: Number.NaN,
      contrast: Number.POSITIVE_INFINITY,
      invert: false,
      channel: "rgb",
    });
    expect(Array.from(nanFiltered)).toEqual(Array.from(sample));

    const extremeDark = applyForensicFilter(sample, {
      brightness: -999,
      contrast: -999,
      invert: false,
      channel: "rgb",
    });
    expect(extremeDark[0]).toBe(0);
    expect(extremeDark[4]).toBe(0);

    const extremeBright = applyForensicFilter(sample, {
      brightness: 999,
      contrast: 999,
      invert: false,
      channel: "rgb",
    });
    expect(extremeBright[0]).toBe(255);
    expect(extremeBright[4]).toBe(255);
  });

  it("computes pixel diffs accurately on identical, mismatched, empty, and official-vs-leaked buffers", () => {
    const emptyDiff = computePixelDiff(
      new Uint8ClampedArray(0),
      new Uint8ClampedArray(0)
    );
    expect(emptyDiff.totalPixels).toBe(0);
    expect(emptyDiff.changedPixels).toBe(0);
    expect(emptyDiff.changePercent).toBe(0);

    const mismatched = computePixelDiff(
      new Uint8ClampedArray([10, 10, 10, 255, 20, 20, 20, 255]),
      new Uint8ClampedArray([10, 10, 10, 255]),
      Number.NaN
    );
    expect(mismatched.totalPixels).toBe(1);
    expect(mismatched.changedPixels).toBe(0);

    const clampedSmall = renderOfficialVsLeakedPair(10, 10);
    expect(clampedSmall.width).toBe(64);
    expect(clampedSmall.height).toBe(64);

    const clampedLarge = renderOfficialVsLeakedPair(4000, Number.NaN);
    expect(clampedLarge.width).toBe(1024);
    expect(clampedLarge.height).toBe(140);

    const pair = renderOfficialVsLeakedPair(240, 140);

    const identical = computePixelDiff(pair.official, pair.official);
    expect(identical.changedPixels).toBe(0);
    expect(identical.totalPixels).toBe(240 * 140);
    expect(identical.changePercent).toBe(0);

    const diff = computePixelDiff(pair.official, pair.leaked);
    expect(diff.totalPixels).toBe(240 * 140);
    expect(diff.changedPixels).toBeGreaterThan(100);
    expect(diff.changePercent).toBeGreaterThan(0);

    const officialLsb = applyForensicFilter(pair.official, {
      ...DEFAULT_FILTER_PARAMS,
      channel: "lsb-r",
    });
    const leakedLsb = applyForensicFilter(pair.leaked, {
      ...DEFAULT_FILTER_PARAMS,
      channel: "lsb-r",
    });
    const lsbDiff = computePixelDiff(officialLsb, leakedLsb);
    expect(lsbDiff.changedPixels).toBeGreaterThan(0);
  });

  it("runs virtual desktop commands safely with dotfile gating and path traversal protection", () => {
    expect(runVirtualCommand("/", "pwd")).toEqual({
      nextCwd: "/",
      lines: ["/"],
    });

    const lsDefault = runVirtualCommand("/", "ls /briefcase");
    expect(lsDefault.error).toBeUndefined();
    expect(lsDefault.lines.some((line) => line.includes("README.txt"))).toBe(
      true
    );
    expect(
      lsDefault.lines.some((line) => line.includes(".case_manifest"))
    ).toBe(false);

    const lsAll = runVirtualCommand("/", "ls -a /briefcase");
    expect(
      lsAll.lines.some((line) => line.includes(".case_manifest"))
    ).toBe(true);

    const cdBriefcase = runVirtualCommand("/", "cd briefcase");
    expect(cdBriefcase.nextCwd).toBe("/briefcase");

    const catManifest = runVirtualCommand("/briefcase", "cat .case_manifest");
    expect(
      catManifest.lines.some((line) => line.includes("PHANTOM-LEDGER-07"))
    ).toBe(true);

    const cdEscape = runVirtualCommand("/briefcase", "cd ../../../../../etc");
    expect(cdEscape.error).toBe(true);
    expect(cdEscape.nextCwd).toBe("/briefcase");
    expect(resolveVirtualPath("/briefcase", "../../../../../..")).toBe("/");
    expect(resolveVirtualPath("/archives", "~/briefcase/.case_manifest")).toBe(
      "/briefcase/.case_manifest"
    );
    expect(runVirtualCommand("/logs", "cd ~/briefcase").nextCwd).toBe(
      "/briefcase"
    );

    const grepRes = runVirtualCommand("/", "grep MERIDIAN /archives");
    expect(
      grepRes.lines.some((line) => line.includes("SILENT-MERIDIAN-42"))
    ).toBe(true);

    const stringsRes = runVirtualCommand(
      "/",
      "strings /drafts/key_fragments.txt"
    );
    expect(
      stringsRes.lines.some((line) => line.includes("PHANTOM-MERIDIAN-09"))
    ).toBe(true);

    const findRes = runVirtualCommand("/", "find manifest");
    expect(findRes.lines).toContain("/briefcase/.case_manifest");

    const missingCat = runVirtualCommand("/", "cat /nope/missing.txt");
    expect(missingCat.error).toBe(true);

    const unknownCmd = runVirtualCommand("/", "rm -rf /");
    expect(unknownCmd.error).toBe(true);
  });

  it("verifies OSINT hunt objectives with case-insensitive normalization", () => {
    for (const objective of OSINT_HUNT_OBJECTIVES) {
      expect(
        verifyHuntObjective(
          objective.id,
          `  ${objective.expectedAnswer.toLowerCase().replace(/-/g, " ")}  `
        )
      ).toBe(true);
      expect(verifyHuntObjective(objective.id, "WRONG-TOKEN")).toBe(false);
    }
    expect(verifyHuntObjective("nonexistent", "PHANTOM-LEDGER-07")).toBe(false);
  });
});
