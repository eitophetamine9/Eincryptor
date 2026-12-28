"use client";

import { Delete, Eraser, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ObsidianCard } from "@/components/layout/ObsidianCard";
import { HandGlyph } from "@/components/visual/HandGlyph";
import {
  getAlphabetForVariant,
  tokenizeForFingerspelling,
  type SignVariant,
} from "@/data/fingerspelling";
import { BRAILLE_REFERENCE } from "@/data/morse-reference";
import type { WasmEngineState } from "@/hooks/useWasmEngine";

interface VisualCodesViewProps {
  readonly engineState: WasmEngineState;
  readonly guidedMode?: VisualMode;
}

type VisualMode = "braille" | "fingerspelling";

const BRAILLE_DOT_LAYOUT: readonly { readonly dot: number; readonly bit: number }[] = [
  { dot: 1, bit: 0x01 },
  { dot: 4, bit: 0x08 },
  { dot: 2, bit: 0x02 },
  { dot: 5, bit: 0x10 },
  { dot: 3, bit: 0x04 },
  { dot: 6, bit: 0x20 },
];

export function VisualCodesView({
  engineState,
  guidedMode,
}: VisualCodesViewProps) {
  const [mode, setMode] = useState<VisualMode>(guidedMode ?? "braille");

  useEffect(() => {
    if (guidedMode) {
      setMode(guidedMode);
    }
  }, [guidedMode]);
  const [bits, setBits] = useState<number>(0x13);
  const [brailleBuffer, setBrailleBuffer] = useState<readonly number[]>([
    0x13, 0x11, 0x07, 0x07, 0x15,
  ]);
  const [variant, setVariant] = useState<SignVariant>("asl");
  const [spellWord, setSpellWord] = useState<string>("CIPHER");
  const [selectedGlyph, setSelectedGlyph] = useState<string>("A");

  const resolvedChar = useMemo(() => {
    if (engineState.status !== "ready") {
      return "";
    }
    return engineState.engine.brailleLookup(bits);
  }, [bits, engineState]);

  const isMapped = resolvedChar !== "" && resolvedChar !== "\uFFFD";

  const bufferDecoded = useMemo(() => {
    if (engineState.status !== "ready") {
      return "";
    }
    return brailleBuffer
      .map((cell) => engineState.engine.brailleLookup(cell))
      .join("");
  }, [brailleBuffer, engineState]);

  const bufferUnicode = useMemo(
    () =>
      brailleBuffer
        .map((cell) => String.fromCodePoint(0x2800 + (cell & 0x3f)))
        .join(""),
    [brailleBuffer]
  );

  const activeDotNumbers = useMemo(
    () =>
      [1, 2, 3, 4, 5, 6].filter((dot) => (bits & (1 << (dot - 1))) !== 0),
    [bits]
  );

  const alphabet = useMemo(() => getAlphabetForVariant(variant), [variant]);
  const spelledTokens = useMemo(
    () => tokenizeForFingerspelling(spellWord, variant),
    [spellWord, variant]
  );

  const activeSignEntry = useMemo(
    () => alphabet.find((item) => item.glyph === selectedGlyph) ?? alphabet[0],
    [alphabet, selectedGlyph]
  );

  const toggleBit = (bit: number) => {
    setBits((prev) => prev ^ bit);
  };

  const appendCurrentCell = () => {
    if (!isMapped) {
      return;
    }
    setBrailleBuffer((prev) => [...prev, bits]);
  };

  const handleVariantChange = (next: SignVariant) => {
    setVariant(next);
    if (next === "asl" && (selectedGlyph === "Ñ" || selectedGlyph === "NG")) {
      setSelectedGlyph("N");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-[11px] tracking-[0.16em] text-zinc-500 uppercase">
            Tactile &amp; Manual Visual Cryptography
          </span>
          <h1 className="mt-1 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-3xl font-semibold tracking-[-0.04em] text-transparent">
            Visual Codes
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-[#0a0a0a] p-1">
          <button
            type="button"
            onClick={() => setMode("braille")}
            className={[
              "min-h-10 rounded-full px-4 text-xs font-medium transition-colors",
              mode === "braille"
                ? "bg-white text-black"
                : "text-zinc-400 hover:text-white",
            ].join(" ")}
          >
            6-Dot Braille
          </button>
          <button
            type="button"
            onClick={() => setMode("fingerspelling")}
            className={[
              "min-h-10 rounded-full px-4 text-xs font-medium transition-colors",
              mode === "fingerspelling"
                ? "bg-white text-black"
                : "text-zinc-400 hover:text-white",
            ].join(" ")}
          >
            ASL / FSL Signs
          </button>
        </div>
      </div>

      {mode === "braille" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <ObsidianCard className="lg:col-span-5">
              <div className="flex flex-col items-center gap-6">
                <div className="flex w-full items-center justify-between font-mono text-xs text-zinc-400">
                  <span>6-DOT CELL</span>
                  <span>
                    MASK 0b{bits.toString(2).padStart(6, "0")}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 rounded-3xl border border-white/[0.08] bg-[#111111] p-6">
                  {BRAILLE_DOT_LAYOUT.map(({ dot, bit }) => {
                    const raised = (bits & bit) !== 0;
                    return (
                      <button
                        key={dot}
                        type="button"
                        aria-pressed={raised}
                        aria-label={`Braille dot ${dot}`}
                        onClick={() => toggleBit(bit)}
                        className={[
                          "flex h-16 w-16 items-center justify-center rounded-full border font-mono text-xs font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                          raised
                            ? "border-white bg-white text-black shadow-[0_0_24px_rgba(255,255,255,0.35)]"
                            : "border-white/[0.14] bg-black text-zinc-500 hover:border-white/[0.3]",
                        ].join(" ")}
                      >
                        {dot}
                      </button>
                    );
                  })}
                </div>

                <div className="flex w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-[#111111] px-4 py-3">
                  <div>
                    <p className="font-mono text-[10px] text-zinc-500 uppercase">
                      WASM Resolution
                    </p>
                    <p className="mt-0.5 font-mono text-2xl font-semibold text-white">
                      {isMapped
                        ? resolvedChar === " "
                          ? "SPACE"
                          : resolvedChar
                        : "UNMAPPED"}
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-3xl text-zinc-200">
                      {String.fromCodePoint(0x2800 + (bits & 0x3f))}
                    </span>
                    <p className="text-[10px] text-zinc-500">
                      {activeDotNumbers.length > 0
                        ? `DOTS ${activeDotNumbers.join("-")}`
                        : "BLANK CELL"}
                    </p>
                  </div>
                </div>

                <div className="grid w-full grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={appendCurrentCell}
                    disabled={!isMapped}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-black hover:bg-zinc-200 disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Append Cell
                  </button>
                  <button
                    type="button"
                    onClick={() => setBits(0)}
                    className="min-h-11 rounded-full border border-white/[0.1] bg-[#111111] px-4 text-xs font-medium text-zinc-300 hover:border-white/[0.25]"
                  >
                    Reset Dots
                  </button>
                </div>
              </div>
            </ObsidianCard>

            <ObsidianCard className="lg:col-span-7">
              <div className="flex h-full flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                      Braille Word Builder
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setBrailleBuffer((prev) => [...prev, 0x00])}
                        className="min-h-11 rounded-full border border-white/[0.08] px-3.5 text-xs text-zinc-300 hover:border-white/[0.2]"
                      >
                        Space
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setBrailleBuffer((prev) => prev.slice(0, -1))
                        }
                        className="inline-flex min-h-11 items-center gap-1 rounded-full border border-white/[0.08] px-3.5 text-xs text-zinc-300 hover:border-white/[0.2]"
                      >
                        <Delete className="h-3.5 w-3.5" aria-hidden="true" />
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={() => setBrailleBuffer([])}
                        className="inline-flex min-h-11 items-center gap-1 rounded-full border border-white/[0.08] px-3.5 text-xs text-zinc-400 hover:border-white/[0.2] hover:text-white"
                      >
                        <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                    <p className="font-mono text-[10px] text-zinc-500 uppercase">
                      Unicode Braille Stream
                    </p>
                    <p className="mt-2 min-h-10 font-mono text-3xl tracking-widest break-words text-white">
                      {bufferUnicode || (
                        <span className="text-xs tracking-normal text-zinc-600">
                          Toggle dots and append cells...
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                    <div className="flex items-center justify-between">
                      <p className="font-mono text-[10px] text-zinc-500 uppercase">
                        WASM Decoded Plaintext
                      </p>
                      {bufferDecoded ? (
                        <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 font-mono text-[10px] text-[#4ade80]">
                          RESOLVED
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2 min-h-8 font-mono text-xl tracking-wider break-words text-zinc-100">
                      {bufferDecoded || (
                        <span className="text-xs tracking-normal text-zinc-600">
                          Empty buffer
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="mb-2.5 font-mono text-[11px] text-zinc-500 uppercase">
                    Grade 1 Reference (Tap to Inspect)
                  </p>
                  <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
                    {BRAILLE_REFERENCE.map((item) => (
                      <button
                        key={item.letter}
                        type="button"
                        onClick={() => setBits(item.bits)}
                        className={[
                          "flex min-h-12 flex-col items-center justify-center rounded-xl border font-mono text-xs transition-colors",
                          bits === item.bits
                            ? "border-white bg-white text-black"
                            : "border-white/[0.07] bg-[#111111] text-zinc-300 hover:border-white/[0.22]",
                        ].join(" ")}
                      >
                        <span className="text-base leading-none">
                          {String.fromCodePoint(0x2800 + item.bits)}
                        </span>
                        <span className="mt-0.5 text-[10px] font-semibold">
                          {item.letter}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </ObsidianCard>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <ObsidianCard>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase">
                  Sign Language Variant
                </span>
                <p className="mt-1 text-sm text-zinc-400">
                  {variant === "asl"
                    ? "American Sign Language 26-letter one-handed manual alphabet."
                    : "Filipino Sign Language manual alphabet including native Ñ and NG digraph cues."}
                </p>
              </div>
              <div className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/[0.1] bg-[#111111] p-1">
                {(["asl", "fsl"] as const).map((nextVariant) => (
                  <button
                    key={nextVariant}
                    type="button"
                    onClick={() => handleVariantChange(nextVariant)}
                    className={[
                      "min-h-10 rounded-full px-5 font-mono text-xs font-semibold uppercase transition-colors",
                      variant === nextVariant
                        ? "bg-white text-black"
                        : "text-zinc-400 hover:text-white",
                    ].join(" ")}
                  >
                    {nextVariant}
                  </button>
                ))}
              </div>
            </div>
          </ObsidianCard>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {activeSignEntry ? (
              <ObsidianCard className="lg:col-span-5">
                <div className="flex flex-col items-center gap-4 text-center">
                  <div className="flex w-full items-center justify-between font-mono text-xs text-zinc-500">
                    <span>{variant.toUpperCase()} HANDSHAPE</span>
                    {activeSignEntry.fslOnly ? (
                      <span className="rounded-full border border-white/[0.16] bg-white/[0.06] px-2 py-0.5 text-[10px] text-zinc-200">
                        FSL NATIVE
                      </span>
                    ) : null}
                  </div>
                  <div className="flex h-36 w-36 items-center justify-center rounded-3xl border border-white/[0.08] bg-[#111111]">
                    <HandGlyph
                      glyph={activeSignEntry.glyph}
                      posture={activeSignEntry.posture}
                    />
                  </div>
                  <div>
                    <p className="font-mono text-4xl font-semibold text-white">
                      {activeSignEntry.glyph}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                      {variant === "fsl"
                        ? activeSignEntry.fslCue
                        : activeSignEntry.aslCue}
                    </p>
                    {variant === "fsl" && activeSignEntry.regionalNote ? (
                      <p className="mt-3 rounded-xl border border-white/[0.08] bg-[#111111] px-3 py-2 font-mono text-[11px] text-zinc-400">
                        {activeSignEntry.regionalNote}
                      </p>
                    ) : null}
                  </div>
                </div>
              </ObsidianCard>
            ) : null}

            <ObsidianCard className="lg:col-span-7">
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="fingerspell-input"
                    className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase"
                  >
                    Interactive Word Speller ({variant.toUpperCase()})
                  </label>
                  <input
                    id="fingerspell-input"
                    type="text"
                    maxLength={24}
                    value={spellWord}
                    onChange={(event) => setSpellWord(event.target.value)}
                    placeholder={
                      variant === "fsl"
                        ? "Try NGAYON or BAYAN..."
                        : "Type a word to spell..."
                    }
                    className="mt-2 min-h-12 w-full rounded-2xl border border-white/[0.08] bg-[#111111] px-4 font-mono text-sm text-white uppercase placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
                  />
                </div>

                {spelledTokens.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                    {spelledTokens.map((entry, idx) => (
                      <button
                        key={`${entry.glyph}-${idx}`}
                        type="button"
                        onClick={() => setSelectedGlyph(entry.glyph)}
                        className="flex flex-col items-center rounded-2xl border border-white/[0.08] bg-[#111111] p-2 transition-colors hover:border-white/[0.24]"
                      >
                        <HandGlyph
                          glyph={entry.glyph}
                          posture={entry.posture}
                          compact
                        />
                        <span className="mt-1 font-mono text-xs font-semibold text-white">
                          {entry.glyph}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-5 text-center font-mono text-xs text-zinc-500">
                    Enter letters ({variant === "fsl" ? "A-Z, Ñ, NG" : "A-Z"}) to
                    generate fingerspelling cards.
                  </div>
                )}
              </div>
            </ObsidianCard>
          </div>

          <ObsidianCard>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-medium text-white">
                {variant.toUpperCase()} Manual Alphabet Grid
              </h2>
              <span className="font-mono text-[11px] text-zinc-500">
                {alphabet.length} GLYPHS
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7 md:grid-cols-9">
              {alphabet.map((entry) => {
                const active = entry.glyph === activeSignEntry?.glyph;
                return (
                  <button
                    key={entry.glyph}
                    type="button"
                    onClick={() => setSelectedGlyph(entry.glyph)}
                    className={[
                      "flex min-h-12 flex-col items-center justify-center rounded-xl border font-mono text-sm font-semibold transition-colors",
                      active
                        ? "border-white bg-white text-black"
                        : "border-white/[0.07] bg-[#111111] text-zinc-200 hover:border-white/[0.22]",
                    ].join(" ")}
                  >
                    {entry.glyph}
                  </button>
                );
              })}
            </div>
          </ObsidianCard>
        </div>
      )}
    </div>
  );
}
