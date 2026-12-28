"use client";

import { CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { ObsidianCard } from "@/components/layout/ObsidianCard";
import type { WasmEngineState } from "@/hooks/useWasmEngine";
import type { CipherId, SolvabilityResult } from "@/types/cipher";

interface PuzzleGraderViewProps {
  readonly engineState: WasmEngineState;
}

const CIPHER_SELECT_OPTIONS: readonly {
  readonly id: CipherId;
  readonly label: string;
}[] = [
  { id: "auto", label: "Auto-Detect Cipher" },
  { id: "caesar", label: "Caesar" },
  { id: "atbash", label: "Atbash" },
  { id: "base64", label: "Base64" },
  { id: "a1z26", label: "A1Z26" },
  { id: "morse", label: "Morse" },
  { id: "braille", label: "Braille" },
];

export function PuzzleGraderView({ engineState }: PuzzleGraderViewProps) {
  const [prompt, setPrompt] = useState<string>(
    "Intercepted terminal note: KHOOR ZRUOG"
  );
  const [cipher, setCipher] = useState<CipherId>("caesar");
  const [answer, setAnswer] = useState<string>("HELLO WORLD");
  const [solvability, setSolvability] = useState<SolvabilityResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleVerifyLocal = () => {
    setError(null);
    if (engineState.status === "error") {
      setError(`WASM engine failed to initialize: ${engineState.message}`);
      return;
    }
    if (engineState.status !== "ready") {
      setError("WASM engine is still initializing.");
      return;
    }
    const res = engineState.engine.verifyPuzzleSolvability(
      prompt,
      cipher,
      answer
    );
    if (!res.ok) {
      setError(res.error);
      setSolvability(null);
      return;
    }
    setSolvability(res.value);
  };

  return (
    <div className="space-y-5">
      <div>
        <span className="font-mono text-[11px] tracking-[0.16em] text-zinc-500 uppercase">
          Stage 1 Rust/WASM Proof + Stage 2 Guarded Llama 3.3
        </span>
        <h1 className="mt-1 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-3xl font-semibold tracking-[-0.04em] text-transparent">
          AI Puzzle Grader
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ObsidianCard className="lg:col-span-7">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="puzzle-prompt"
                className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase"
              >
                Puzzle Clue &amp; Ciphertext
              </label>
              <textarea
                id="puzzle-prompt"
                rows={4}
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder="Paste your ARG puzzle clue and ciphertext..."
                className="mt-2 w-full resize-none rounded-2xl border border-white/[0.08] bg-[#111111] p-4 font-mono text-sm text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="puzzle-cipher"
                  className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase"
                >
                  Cipher Type
                </label>
                <select
                  id="puzzle-cipher"
                  value={cipher}
                  onChange={(event) => {
                    const value = event.target.value;
                    const found = CIPHER_SELECT_OPTIONS.find(
                      (option) => option.id === value
                    );
                    if (found) {
                      setCipher(found.id);
                    }
                  }}
                  className="mt-2 min-h-12 w-full rounded-2xl border border-white/[0.08] bg-[#111111] px-4 font-mono text-sm text-white focus:border-white/30 focus:outline-none"
                >
                  {CIPHER_SELECT_OPTIONS.map((option) => (
                    <option key={option.id} value={option.id} className="bg-black">
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="puzzle-answer"
                  className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase"
                >
                  Expected Solution
                </label>
                <input
                  id="puzzle-answer"
                  type="text"
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder="Expected decoded answer..."
                  className="mt-2 min-h-12 w-full rounded-2xl border border-white/[0.08] bg-[#111111] px-4 font-mono text-sm text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleVerifyLocal}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-medium text-black transition-transform hover:bg-zinc-200 active:scale-[0.98]"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Run Deterministic Solvability Check
            </button>
          </div>
        </ObsidianCard>

        <ObsidianCard className="lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                Verification Output
              </span>
              {solvability ? (
                <span
                  className={[
                    "rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium",
                    solvability.solvable
                      ? "border-emerald-400/20 bg-emerald-400/10 text-[#4ade80]"
                      : "border-white/[0.15] bg-[#111111] text-zinc-300",
                  ].join(" ")}
                >
                  {solvability.solvable ? "SOLVABLE" : "UNSOLVABLE"}
                </span>
              ) : null}
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-2xl border border-zinc-700 bg-[#111111] p-4 font-mono text-xs text-zinc-200"
              >
                {error}
              </div>
            ) : solvability ? (
              <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#111111] p-4 font-mono text-xs">
                <div className="flex items-center gap-2 text-sm font-medium text-white">
                  {solvability.solvable ? (
                    <CheckCircle2
                      className="h-4 w-4 text-[#4ade80]"
                      aria-hidden="true"
                    />
                  ) : (
                    <ShieldAlert
                      className="h-4 w-4 text-zinc-400"
                      aria-hidden="true"
                    />
                  )}
                  <span>{solvability.reasoning}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-3 text-[11px] text-zinc-400">
                  <div>
                    <span className="text-zinc-600">CIPHER</span>
                    <p className="mt-0.5 text-zinc-200 uppercase">
                      {solvability.matched_cipher}
                    </p>
                  </div>
                  <div>
                    <span className="text-zinc-600">SHIFT</span>
                    <p className="mt-0.5 text-zinc-200">
                      {solvability.detected_shift ?? "N/A"}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-5 font-mono text-xs leading-relaxed text-zinc-500">
                Submit a puzzle to run deterministic Rust/WASM verification.
              </div>
            )}
          </div>
        </ObsidianCard>
      </div>
    </div>
  );
}
