"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Globe,
  Grid3X3,
  Radio,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";
import { useRef } from "react";
import { RaccoonAsciiHero } from "@/components/brand/RaccoonAsciiLogo";
import { ObsidianCard } from "@/components/layout/ObsidianCard";
import type { WasmEngineState } from "@/hooks/useWasmEngine";
import type { AppTab } from "@/types/navigation";

interface OverviewViewProps {
  readonly engineState: WasmEngineState;
  readonly onNavigate: (tab: AppTab) => void;
  readonly onStartTour: () => void;
}

const WAVEFORM_BARS: readonly number[] = [
  24, 52, 34, 78, 92, 46, 68, 86, 40, 62, 95, 58, 30, 74, 48, 82, 36, 64,
];

export function OverviewView({
  engineState,
  onNavigate,
  onStartTour,
}: OverviewViewProps) {
  const heroRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const pedestalY = useTransform(scrollYProgress, [0, 1], [0, prefersReduced ? 0 : -24]);
  const glowOpacity = useTransform(scrollYProgress, [0, 1], [1, prefersReduced ? 1 : 0.35]);

  const sampleCipher =
    engineState.status === "ready"
      ? engineState.engine.runicEncode("OBSIDIAN")
      : "ᛟᛒᛊᛁᛞᛁᚨᚾ";

  return (
    <div className="space-y-6">
      <div
        ref={heroRef}
        className="relative overflow-hidden rounded-[2rem] border border-white/[0.08] bg-[#050505]/92 px-5 py-10 sm:px-10 sm:py-14"
      >
        <div
          aria-hidden="true"
          className="obsidian-fluted pointer-events-none absolute inset-0 opacity-55"
        />
        <motion.div
          aria-hidden="true"
          style={{ opacity: glowOpacity }}
          className="pointer-events-none absolute inset-x-0 -bottom-24 mx-auto h-72 w-4/5 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.16)_0%,rgba(255,255,255,0.03)_48%,transparent_72%)] blur-2xl"
        />

        <div className="relative z-10 mx-auto grid max-w-5xl items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 text-center lg:col-span-7 lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#0a0a0a]/90 px-3.5 py-1.5 font-mono text-[11px] tracking-[0.14em] text-zinc-300 uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              Rust/WASM ARG Workbench
            </div>

            <h1 className="bg-gradient-to-b from-white via-zinc-200 to-zinc-500 bg-clip-text text-4xl font-semibold tracking-[-0.04em] text-transparent sm:text-5xl lg:text-6xl lg:leading-[1.04]">
              ARG Ciphers.
              <br />
              Deterministic Proof.
            </h1>

            <p className="mx-auto max-w-md text-sm text-zinc-400 sm:text-base lg:mx-0">
              Offline ciphers, spectrograms, SSTV radio, logic grids, OSINT forensics, and guarded AI grading.
            </p>

            <div className="flex flex-col items-center justify-center gap-3 pt-1 sm:flex-row lg:justify-start">
              <button
                type="button"
                onClick={() => onNavigate("cipher-lab")}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-medium text-black transition-transform hover:bg-zinc-200 active:scale-[0.98] sm:w-auto"
              >
                Open Cipher Lab
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("ai-grader")}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.03] px-6 py-3 text-sm font-medium text-zinc-200 transition-colors hover:border-white/[0.24] hover:bg-white/[0.06] sm:w-auto"
              >
                Grade Puzzle
                <ArrowUpRight className="h-4 w-4 text-zinc-400" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onStartTour}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-white/[0.08] bg-transparent px-5 py-3 text-sm font-medium text-zinc-400 transition-colors hover:border-white/[0.2] hover:text-white sm:w-auto"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                Tour
              </button>
            </div>
          </div>

          <motion.div style={{ y: pedestalY }} className="lg:col-span-5">
            <RaccoonAsciiHero verified={engineState.status === "ready"} />
          </motion.div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <ObsidianCard className="md:col-span-7" delay={0.04} interactive>
          <div className="flex h-full flex-col justify-between gap-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 uppercase">
                  01 / WASM Engine
                </span>
                <h2 className="mt-1.5 text-xl font-medium tracking-[-0.03em] text-white sm:text-2xl">
                  11 Deterministic Codecs
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Caesar, Runic, Vigenère, Base64, Hex, Binary, Rail Fence &amp; more.
                </p>
              </div>
              {engineState.status === "ready" ? (
                <span className="shrink-0 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 font-mono text-[10px] font-medium text-[#4ade80]">
                  PASS
                </span>
              ) : (
                <span className="shrink-0 rounded-full border border-white/[0.1] bg-[#111111] px-2.5 py-1 font-mono text-[10px] font-medium text-zinc-400">
                  INIT
                </span>
              )}
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4 font-mono text-xs">
              <div className="flex items-center justify-between text-zinc-500">
                <span>ELDER FUTHARK</span>
                <span>WASM LIVE</span>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-zinc-300">OBSIDIAN</span>
                <span className="text-base tracking-widest text-white">
                  {sampleCipher}
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onNavigate("cipher-lab")}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.1] px-4 text-xs font-medium text-white transition-colors hover:bg-white hover:text-black"
              >
                Cipher Lab
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </ObsidianCard>

        <ObsidianCard className="md:col-span-5" delay={0.1} interactive>
          <div className="flex h-full flex-col justify-between gap-5">
            <div>
              <span className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 uppercase">
                02 / Audio &amp; Radio Signals
              </span>
              <h2 className="mt-1.5 text-xl font-medium tracking-[-0.03em] text-white">
                Signals &amp; Spectrograms
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Morse CW keyer, audio spectrograms, SSTV scanlines, frame flashes &amp; DTMF.
              </p>
            </div>

            <div
              aria-hidden="true"
              className="flex h-20 items-end justify-between gap-1.5 rounded-2xl border border-white/[0.06] bg-[#111111] px-4 py-3"
            >
              {WAVEFORM_BARS.map((height, idx) => (
                <div
                  key={idx}
                  style={{ height: `${height}%` }}
                  className="w-full rounded-t-sm bg-gradient-to-t from-zinc-700 via-zinc-300 to-white opacity-85"
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => onNavigate("signal-lab")}
              className="inline-flex min-h-11 w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-[#111111] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
            >
              <span className="flex items-center gap-2">
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                Open Signals Lab
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </ObsidianCard>

        <ObsidianCard className="md:col-span-6" delay={0.14} interactive>
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 uppercase">
                  03 / Constraint &amp; State Puzzles
                </span>
                <h2 className="mt-1.5 text-lg font-medium tracking-[-0.03em] text-white">
                  Logic &amp; Grid Challenges
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Nonograms, coordinate Sudoku locks, sliding tile fragments &amp; relay state machines.
                </p>
              </div>
              <Grid3X3 className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
              <div className="rounded-xl border border-white/[0.08] bg-[#111111] px-3 py-2 text-zinc-300">
                <span className="text-zinc-500">NONOGRAM</span>
                <p className="mt-0.5 text-white">5×5 &amp; 7×7 SIGILS</p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#111111] px-3 py-2 text-zinc-300">
                <span className="text-zinc-500">STATE GATE</span>
                <p className="mt-0.5 text-white">DFA + LOCK DIALS</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("logic-lab")}
              className="inline-flex min-h-11 items-center justify-between rounded-2xl border border-white/[0.08] bg-[#111111] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
            >
              <span>Open Logic Lab</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </ObsidianCard>

        <ObsidianCard className="md:col-span-6" delay={0.18} interactive>
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 uppercase">
                  04 / Digital &amp; Web Sleuthing
                </span>
                <h2 className="mt-1.5 text-lg font-medium tracking-[-0.03em] text-white">
                  OSINT &amp; Forensics Lab
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  PNG/JPEG/HTML metadata trails, contrast/LSB diff lab &amp; virtual desktop file hunt.
                </p>
              </div>
              <ScanSearch className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
              <div className="rounded-xl border border-white/[0.08] bg-[#111111] px-3 py-2 text-zinc-300">
                <span className="text-zinc-500">FORENSICS</span>
                <p className="mt-0.5 text-white">EXIF · LSB · DIFF</p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#111111] px-3 py-2 text-zinc-300">
                <span className="text-zinc-500">VIRTUAL FS</span>
                <p className="mt-0.5 text-white">LOGS · DIFFS · GREP</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("osint-lab")}
              className="inline-flex min-h-11 items-center justify-between rounded-2xl border border-white/[0.08] bg-[#111111] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
            >
              <span>Open OSINT Lab</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </ObsidianCard>

        <ObsidianCard className="md:col-span-6" delay={0.22} interactive>
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 uppercase">
                  05 / Community &amp; Archive
                </span>
                <h2 className="mt-1.5 text-lg font-medium tracking-[-0.03em] text-white">
                  Famous ARGs &amp; Anonymous Board
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Explore iconic live ARGs or drop your own puzzle anonymously with SHA-256 answer checks.
                </p>
              </div>
              <Globe className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
              <div className="rounded-xl border border-white/[0.08] bg-[#111111] px-3 py-2 text-zinc-300">
                <span className="text-zinc-500">ARCHIVE</span>
                <p className="mt-0.5 text-white">10 ICONIC ARGS</p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#111111] px-3 py-2 text-zinc-300">
                <span className="text-zinc-500">DEAD-DROPS</span>
                <p className="mt-0.5 text-[#4ade80]">ANON · LIVE D1</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("arg-hub")}
              className="inline-flex min-h-11 items-center justify-between rounded-2xl border border-white/[0.08] bg-[#111111] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
            >
              <span>Open ARG Hub</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </ObsidianCard>

        <ObsidianCard className="md:col-span-6" delay={0.26} interactive>
          <div className="flex h-full flex-col justify-between gap-4">
            <div>
              <span className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 uppercase">
                06 / Hybrid Grader
              </span>
              <h2 className="mt-1.5 text-lg font-medium tracking-[-0.03em] text-white">
                AI Puzzle Audit
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                WASM solvability + Llama 3.3 fairness.
              </p>
            </div>

            <div className="space-y-2 rounded-2xl border border-white/[0.08] bg-[#111111] p-3 font-mono text-[11px]">
              <div className="flex items-center justify-between text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#4ade80]" aria-hidden="true" />
                  WASM Proof
                </span>
                <span className="text-[#4ade80]">EXACT</span>
              </div>
              <div className="flex items-center justify-between text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                  Prompt Guard
                </span>
                <span>LOCKED</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("ai-grader")}
              className="inline-flex min-h-11 items-center justify-between rounded-2xl border border-white/[0.08] bg-[#111111] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
            >
              <span>Grade Puzzle</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </ObsidianCard>

        <ObsidianCard className="md:col-span-6" delay={0.3} interactive>
          <div className="flex h-full flex-col justify-between gap-4">
            <div>
              <span className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 uppercase">
                07 / 6-Dot Tactile
              </span>
              <h2 className="mt-1.5 text-lg font-medium tracking-[-0.03em] text-white">
                Braille Pad
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Bitmask cell to Grade 1 letters.
              </p>
            </div>

            <div className="mx-auto grid grid-cols-2 gap-2.5 rounded-2xl border border-white/[0.08] bg-[#111111] p-3.5">
              {[true, true, false, false, true, false].map((raised, idx) => (
                <span
                  key={idx}
                  className={[
                    "h-3.5 w-3.5 rounded-full border",
                    raised
                      ? "border-white bg-white shadow-[0_0_12px_rgba(255,255,255,0.45)]"
                      : "border-white/[0.15] bg-black",
                  ].join(" ")}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => onNavigate("visual-codes")}
              className="inline-flex min-h-11 items-center justify-between rounded-2xl border border-white/[0.08] bg-[#111111] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
            >
              <span>Braille Pad</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </ObsidianCard>

        <ObsidianCard className="md:col-span-6" delay={0.34} interactive>
          <div className="flex h-full flex-col justify-between gap-4">
            <div>
              <span className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 uppercase">
                08 / Manual Signs
              </span>
              <h2 className="mt-1.5 text-lg font-medium tracking-[-0.03em] text-white">
                ASL &amp; FSL
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Toggle ASL and FSL (with Ñ &amp; NG).
              </p>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#111111] px-4 py-3 font-mono text-xs">
              <span className="text-zinc-500">MODE</span>
              <div className="flex gap-1.5">
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-black">
                  ASL
                </span>
                <span className="rounded-full border border-white/[0.14] px-2.5 py-0.5 text-[10px] text-zinc-300">
                  FSL
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("visual-codes")}
              className="inline-flex min-h-11 items-center justify-between rounded-2xl border border-white/[0.08] bg-[#111111] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
            >
              <span>Fingerspelling</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </ObsidianCard>
      </div>
    </div>
  );
}
