"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, ArrowUpRight, CheckCircle2, Radio, ShieldCheck } from "lucide-react";
import { useRef } from "react";
import { RaccoonAsciiHero } from "@/components/brand/RaccoonAsciiLogo";
import { ObsidianCard } from "@/components/layout/ObsidianCard";
import type { WasmEngineState } from "@/hooks/useWasmEngine";
import type { AppTab } from "@/types/navigation";

interface OverviewViewProps {
  readonly engineState: WasmEngineState;
  readonly onNavigate: (tab: AppTab) => void;
}

const WAVEFORM_BARS: readonly number[] = [
  24, 52, 34, 78, 92, 46, 68, 86, 40, 62, 95, 58, 30, 74, 48, 82, 36, 64,
];

export function OverviewView({ engineState, onNavigate }: OverviewViewProps) {
  const heroRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const pedestalY = useTransform(scrollYProgress, [0, 1], [0, prefersReduced ? 0 : -26]);
  const glowOpacity = useTransform(scrollYProgress, [0, 1], [1, prefersReduced ? 1 : 0.35]);

  const sampleCipher =
    engineState.status === "ready"
      ? engineState.engine.caesarEncode("OBSIDIAN SANCTUARY", 7)
      : null;

  const livePreview =
    sampleCipher && sampleCipher.ok ? sampleCipher.value : "VIZPKPHU ZHUJABHYF";

  return (
    <div className="space-y-8">
      <div
        ref={heroRef}
        className="relative overflow-hidden rounded-[2rem] border border-white/[0.08] bg-[#050505] px-5 py-12 sm:px-10 sm:py-16"
      >
        <div
          aria-hidden="true"
          className="obsidian-fluted pointer-events-none absolute inset-0 opacity-60"
        />
        <motion.div
          aria-hidden="true"
          style={{ opacity: glowOpacity }}
          className="pointer-events-none absolute inset-x-0 -bottom-24 mx-auto h-72 w-4/5 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.18)_0%,rgba(255,255,255,0.03)_48%,transparent_72%)] blur-2xl"
        />

        <div className="relative z-10 mx-auto grid max-w-5xl items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 text-center lg:col-span-7 lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#0a0a0a]/90 px-3.5 py-1.5 font-mono text-[11px] tracking-[0.14em] text-zinc-300 uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              Deterministic ARG Cryptography
            </div>

            <h1 className="bg-gradient-to-b from-white via-zinc-200 to-zinc-500 bg-clip-text text-4xl font-semibold tracking-[-0.04em] text-transparent sm:text-5xl lg:text-6xl lg:leading-[1.05]">
              Where ARG Ciphers Find Deterministic Proof
            </h1>

            <p className="mx-auto max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base lg:mx-0">
              Decode classical ciphers in Rust/WASM, tap live Morse waveforms,
              master 6-dot Braille and ASL/FSL fingerspelling, and grade
              custom puzzles with a cryptography-locked Llama 3.3 reviewer.
            </p>

            <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row lg:justify-start">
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
                Grade a Puzzle
                <ArrowUpRight className="h-4 w-4 text-zinc-400" aria-hidden="true" />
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
          <div className="flex h-full flex-col justify-between gap-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#111111] px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] text-zinc-400 uppercase">
                  01 / WASM Engine
                </span>
                <h2 className="mt-3 text-xl font-medium tracking-[-0.03em] text-white sm:text-2xl">
                  Zero-Hallucination Cipher Core
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-zinc-400">
                  Every Caesar shift, Atbash mirror, Base64 frame, A1Z26 index,
                  Morse code, and Braille cell runs locally inside compiled Rust
                  WebAssembly.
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
                <span>CAESAR SHIFT +07</span>
                <span>PLAINTEXT -&gt; CIPHER</span>
              </div>
              <div className="mt-2.5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-zinc-300">OBSIDIAN SANCTUARY</span>
                <span className="text-white">{livePreview}</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-zinc-500">
                6 DETERMINISTIC CODECS + BRUTE-FORCE SWEEP
              </span>
              <button
                type="button"
                onClick={() => onNavigate("cipher-lab")}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.1] px-4 text-xs font-medium text-white transition-colors hover:bg-white hover:text-black"
              >
                Launch Lab
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </ObsidianCard>

        <ObsidianCard className="md:col-span-5" delay={0.1} interactive>
          <div className="flex h-full flex-col justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#111111] px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] text-zinc-400 uppercase">
                02 / Web Audio CW
              </span>
              <h2 className="mt-3 text-xl font-medium tracking-[-0.03em] text-white">
                Tactile Morse Tapper
              </h2>
              <p className="mt-1.5 text-sm text-zinc-400">
                650 Hz sine-wave synthesis with 180 ms dot/dash hold detection
                and instant WASM decoding.
              </p>
            </div>

            <div
              aria-hidden="true"
              className="flex h-24 items-end justify-between gap-1.5 rounded-2xl border border-white/[0.06] bg-[#111111] px-4 py-3"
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
              onClick={() => onNavigate("morse-tapper")}
              className="inline-flex min-h-11 w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-[#111111] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
            >
              <span className="flex items-center gap-2">
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                Open Morse Keyer
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </ObsidianCard>

        <ObsidianCard className="md:col-span-4" delay={0.14} interactive>
          <div className="flex h-full flex-col justify-between gap-5">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#111111] px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] text-zinc-400 uppercase">
                03 / 6-Dot Tactile
              </span>
              <h2 className="mt-3 text-lg font-medium tracking-[-0.03em] text-white">
                Braille Bitmask Pad
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Toggle dots 1 to 6 and resolve Grade 1 letters via Rust bitmask
                lookup.
              </p>
            </div>

            <div className="mx-auto grid grid-cols-2 gap-2.5 rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
              {[true, true, false, false, true, false].map((raised, idx) => (
                <span
                  key={idx}
                  className={[
                    "h-4 w-4 rounded-full border",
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
              <span>Inspect Braille Pad</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </ObsidianCard>

        <ObsidianCard className="md:col-span-4" delay={0.18} interactive>
          <div className="flex h-full flex-col justify-between gap-5">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#111111] px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] text-zinc-400 uppercase">
                04 / Manual Alphabet
              </span>
              <h2 className="mt-3 text-lg font-medium tracking-[-0.03em] text-white">
                ASL &amp; FSL Fingerspelling
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Switch seamlessly between ASL and Filipino Sign Language (with
                Ñ and NG).
              </p>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#111111] px-4 py-3 font-mono text-xs">
              <span className="text-zinc-400">VARIANT</span>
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
              <span>Open Fingerspelling</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </ObsidianCard>

        <ObsidianCard className="md:col-span-4" delay={0.22} interactive>
          <div className="flex h-full flex-col justify-between gap-5">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#111111] px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] text-zinc-400 uppercase">
                05 / Hybrid Grader
              </span>
              <h2 className="mt-3 text-lg font-medium tracking-[-0.03em] text-white">
                Two-Stage Puzzle Audit
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Rust/WASM proves solvability first; guarded Llama 3.3 scores
                fairness and hints.
              </p>
            </div>

            <div className="space-y-2 rounded-2xl border border-white/[0.08] bg-[#111111] p-3 font-mono text-[11px]">
              <div className="flex items-center justify-between text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#4ade80]" aria-hidden="true" />
                  WASM Solvability
                </span>
                <span className="text-[#4ade80]">EXACT</span>
              </div>
              <div className="flex items-center justify-between text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                  Prompt Guard
                </span>
                <span>CRYPTO ONLY</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("ai-grader")}
              className="inline-flex min-h-11 items-center justify-between rounded-2xl border border-white/[0.08] bg-[#111111] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
            >
              <span>Evaluate Puzzle</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </ObsidianCard>
      </div>
    </div>
  );
}
