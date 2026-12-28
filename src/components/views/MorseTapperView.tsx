"use client";

import {
  Delete,
  Eraser,
  Play,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ObsidianCard } from "@/components/layout/ObsidianCard";
import { MORSE_CHEAT_SHEET } from "@/data/morse-reference";
import type { WasmEngineState } from "@/hooks/useWasmEngine";
import {
  MORSE_DASH_THRESHOLD_MS,
  MORSE_LETTER_GAP_MS,
  MorseAudioSynth,
} from "@/lib/morse-audio";

interface MorseTapperViewProps {
  readonly engineState: WasmEngineState;
}

interface MorseBufferState {
  readonly sequence: string;
  readonly pending: string;
}

export function MorseTapperView({ engineState }: MorseTapperViewProps) {
  const synthRef = useRef<MorseAudioSynth | null>(null);
  const pressStartRef = useRef<number | null>(null);
  const letterTimerRef = useRef<number | null>(null);
  const holdRafRef = useRef<number | null>(null);

  const [buffer, setBuffer] = useState<MorseBufferState>({
    sequence: "... --- ...",
    pending: "",
  });
  const [isPressed, setIsPressed] = useState<boolean>(false);
  const [holdMs, setHoldMs] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [signalLit, setSignalLit] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [frequency, setFrequency] = useState<number>(650);

  useEffect(() => {
    const synth = new MorseAudioSynth();
    synthRef.current = synth;
    return () => {
      if (letterTimerRef.current !== null) {
        window.clearTimeout(letterTimerRef.current);
      }
      if (holdRafRef.current !== null) {
        window.cancelAnimationFrame(holdRafRef.current);
      }
      synth.dispose();
      synthRef.current = null;
    };
  }, []);

  const combinedMorse = useMemo(() => {
    const parts = [buffer.sequence.trim(), buffer.pending.trim()].filter(Boolean);
    return parts.join(" ");
  }, [buffer]);

  const decodedResult = useMemo(() => {
    if (engineState.status !== "ready" || !combinedMorse) {
      return { ok: true as const, text: "" };
    }
    const res = engineState.engine.morseDecode(combinedMorse);
    if (res.ok) {
      return { ok: true as const, text: res.value };
    }
    return { ok: false as const, error: res.error };
  }, [combinedMorse, engineState]);

  const clearLetterTimer = useCallback(() => {
    if (letterTimerRef.current !== null) {
      window.clearTimeout(letterTimerRef.current);
      letterTimerRef.current = null;
    }
  }, []);

  const commitPendingSymbol = useCallback(() => {
    clearLetterTimer();
    setBuffer((prev) => {
      if (!prev.pending) {
        return prev;
      }
      const nextSequence = prev.sequence.trim()
        ? `${prev.sequence.trim()} ${prev.pending}`
        : prev.pending;
      return { sequence: nextSequence, pending: "" };
    });
  }, [clearLetterTimer]);

  const scheduleLetterCommit = useCallback(() => {
    clearLetterTimer();
    letterTimerRef.current = window.setTimeout(() => {
      commitPendingSymbol();
    }, MORSE_LETTER_GAP_MS);
  }, [clearLetterTimer, commitPendingSymbol]);

  const handlePressCancel = useCallback(() => {
    if (pressStartRef.current === null) {
      return;
    }
    pressStartRef.current = null;
    if (holdRafRef.current !== null) {
      window.cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    setIsPressed(false);
    setHoldMs(0);
    synthRef.current?.stopLiveTone();
  }, []);

  const handlePressStart = useCallback(() => {
    if (pressStartRef.current !== null) {
      return;
    }
    clearLetterTimer();
    synthRef.current?.stopQueue();
    setIsPlaying(false);
    setSignalLit(false);

    const start = performance.now();
    pressStartRef.current = start;
    setIsPressed(true);
    setHoldMs(0);
    synthRef.current?.startLiveTone();

    const tick = () => {
      if (pressStartRef.current === null) {
        return;
      }
      setHoldMs(Math.round(performance.now() - pressStartRef.current));
      holdRafRef.current = window.requestAnimationFrame(tick);
    };
    holdRafRef.current = window.requestAnimationFrame(tick);
  }, [clearLetterTimer]);

  const handlePressEnd = useCallback(() => {
    if (pressStartRef.current === null) {
      return;
    }
    const duration = performance.now() - pressStartRef.current;
    pressStartRef.current = null;
    if (holdRafRef.current !== null) {
      window.cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    setIsPressed(false);
    setHoldMs(0);
    synthRef.current?.stopLiveTone();

    const unit = duration > MORSE_DASH_THRESHOLD_MS ? "-" : ".";
    setBuffer((prev) => ({
      sequence: prev.sequence,
      pending: `${prev.pending}${unit}`,
    }));
    scheduleLetterCommit();
  }, [scheduleLetterCommit]);

  const handleWordBreak = () => {
    clearLetterTimer();
    setBuffer((prev) => {
      const merged = [prev.sequence.trim(), prev.pending.trim()]
        .filter(Boolean)
        .join(" ");
      if (!merged || merged.endsWith("/")) {
        return { sequence: merged, pending: "" };
      }
      return { sequence: `${merged} /`, pending: "" };
    });
  };

  const handleBackspace = () => {
    clearLetterTimer();
    setBuffer((prev) => {
      if (prev.pending) {
        return {
          sequence: prev.sequence,
          pending: prev.pending.slice(0, -1),
        };
      }
      const tokens = prev.sequence.trim().split(/\s+/).filter(Boolean);
      tokens.pop();
      return { sequence: tokens.join(" "), pending: "" };
    });
  };

  const handleClear = () => {
    clearLetterTimer();
    handlePressCancel();
    synthRef.current?.stopQueue();
    setIsPlaying(false);
    setSignalLit(false);
    setBuffer({ sequence: "", pending: "" });
  };

  const handlePlayToggle = () => {
    if (isPlaying) {
      synthRef.current?.stopQueue();
      setIsPlaying(false);
      setSignalLit(false);
      return;
    }
    if (!combinedMorse) {
      return;
    }
    setIsPlaying(true);
    synthRef.current?.playSequence(combinedMorse, 80, {
      onSignalChange: (active) => setSignalLit(active),
      onComplete: () => {
        setIsPlaying(false);
        setSignalLit(false);
      },
    });
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    synthRef.current?.setMuted(next);
    if (next) {
      setIsPlaying(false);
      setSignalLit(false);
    }
  };

  const handleFrequencyChange = (hz: number) => {
    setFrequency(hz);
    synthRef.current?.setFrequency(hz);
  };

  const handleCheatTap = (code: string) => {
    clearLetterTimer();
    setIsPlaying(false);
    setBuffer((prev) => {
      const merged = [prev.sequence.trim(), prev.pending.trim(), code]
        .filter(Boolean)
        .join(" ");
      return { sequence: merged, pending: "" };
    });
    synthRef.current?.playSequence(code, 75, {
      onSignalChange: (active) => setSignalLit(active),
      onComplete: () => setSignalLit(false),
    });
  };

  const isDashThreshold = holdMs > MORSE_DASH_THRESHOLD_MS;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-[11px] tracking-[0.16em] text-zinc-500 uppercase">
            Web Audio CW Synthesizer + WASM Decoder
          </span>
          <h1 className="mt-1 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-3xl font-semibold tracking-[-0.04em] text-transparent">
            Morse Tapper
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-h-11 items-center gap-2 rounded-full border border-white/[0.08] bg-[#0a0a0a] px-3 py-1.5 font-mono text-[11px] text-zinc-400">
            <label htmlFor="morse-hz">{frequency} Hz</label>
            <input
              id="morse-hz"
              type="range"
              min={400}
              max={900}
              step={25}
              value={frequency}
              onChange={(event) => handleFrequencyChange(Number(event.target.value))}
              className="w-20 cursor-pointer accent-white"
            />
          </div>
          <button
            type="button"
            onClick={handleToggleMute}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#0a0a0a] px-4 text-xs text-zinc-200 hover:border-white/[0.2]"
            aria-label={muted ? "Unmute Morse audio" : "Mute Morse audio"}
          >
            {muted ? (
              <>
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                Muted
              </>
            ) : (
              <>
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                Audio On
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ObsidianCard className="lg:col-span-7">
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-zinc-400">
                THRESHOLD: &le;{MORSE_DASH_THRESHOLD_MS}ms DOT / &gt;
                {MORSE_DASH_THRESHOLD_MS}ms DASH
              </span>
              <span
                className={[
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px]",
                  isPressed || signalLit
                    ? "border-white/40 bg-white text-black"
                    : "border-white/[0.08] bg-[#111111] text-zinc-500",
                ].join(" ")}
              >
                {isPressed || signalLit ? "TX ACTIVE" : "IDLE"}
              </span>
            </div>

            <button
              type="button"
              onPointerDown={(event) => {
                try {
                  event.currentTarget.setPointerCapture(event.pointerId);
                } catch {}
                handlePressStart();
              }}
              onPointerUp={handlePressEnd}
              onPointerCancel={handlePressCancel}
              onBlur={handlePressCancel}
              onKeyDown={(event) => {
                if ((event.code === "Space" || event.code === "Enter") && !event.repeat) {
                  event.preventDefault();
                  handlePressStart();
                }
              }}
              onKeyUp={(event) => {
                if (event.code === "Space" || event.code === "Enter") {
                  event.preventDefault();
                  handlePressEnd();
                }
              }}
              className={[
                "relative flex min-h-48 w-full touch-none flex-col items-center justify-center rounded-3xl border transition-all duration-100 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                isPressed
                  ? "scale-[0.985] border-white bg-white text-black shadow-[0_0_50px_rgba(255,255,255,0.22)]"
                  : "border-white/[0.12] bg-[#111111] text-white hover:border-white/[0.24]",
              ].join(" ")}
            >
              <span className="font-mono text-4xl font-semibold tracking-widest">
                {isPressed ? (isDashThreshold ? "—" : "•") : "TAP"}
              </span>
              <span
                className={[
                  "mt-3 font-mono text-xs tracking-[0.14em] uppercase",
                  isPressed ? "text-zinc-700" : "text-zinc-400",
                ].join(" ")}
              >
                {isPressed
                  ? `${holdMs} ms (${isDashThreshold ? "DASH" : "DOT"})`
                  : "Press & Hold or Spacebar"}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <button
                type="button"
                onClick={commitPendingSymbol}
                className="min-h-11 rounded-2xl border border-white/[0.08] bg-[#111111] px-3 text-xs font-medium text-zinc-200 hover:border-white/[0.2]"
              >
                Next Letter
              </button>
              <button
                type="button"
                onClick={handleWordBreak}
                className="min-h-11 rounded-2xl border border-white/[0.08] bg-[#111111] px-3 text-xs font-medium text-zinc-200 hover:border-white/[0.2]"
              >
                Word Break (/)
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-white/[0.08] bg-[#111111] px-3 text-xs font-medium text-zinc-200 hover:border-white/[0.2]"
              >
                <Delete className="h-3.5 w-3.5" aria-hidden="true" />
                Back
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-white/[0.08] bg-[#111111] px-3 text-xs font-medium text-zinc-400 hover:border-white/[0.2] hover:text-white"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
            </div>
          </div>
        </ObsidianCard>

        <ObsidianCard className="lg:col-span-5">
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                  Signal Buffer
                </span>
                <button
                  type="button"
                  onClick={handlePlayToggle}
                  disabled={!combinedMorse}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-black hover:bg-zinc-200 disabled:opacity-40"
                >
                  {isPlaying ? (
                    <>
                      <Square className="h-3 w-3" aria-hidden="true" />
                      Stop Audio
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3" aria-hidden="true" />
                      Play Sequence
                    </>
                  )}
                </button>
              </div>

              <div className="min-h-24 rounded-2xl border border-white/[0.08] bg-[#111111] p-4 font-mono text-base tracking-[0.18em] break-words text-zinc-200">
                {combinedMorse || (
                  <span className="text-xs tracking-normal text-zinc-600">
                    Tap dots and dashes or pick from the cheat sheet...
                  </span>
                )}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                    WASM Decoded Text
                  </span>
                  {decodedResult.ok && decodedResult.text ? (
                    <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 font-mono text-[10px] text-[#4ade80]">
                      DECODED
                    </span>
                  ) : null}
                </div>
                <div
                  role="status"
                  aria-live="polite"
                  className="min-h-20 rounded-2xl border border-white/[0.08] bg-[#111111] p-4 font-mono text-lg tracking-wider text-white"
                >
                  {decodedResult.ok ? (
                    decodedResult.text || (
                      <span className="text-xs tracking-normal text-zinc-600">
                        Awaiting Morse sequence...
                      </span>
                    )
                  ) : (
                    <span className="text-xs tracking-normal text-zinc-400">
                      {decodedResult.error}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </ObsidianCard>
      </div>

      <ObsidianCard>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-medium text-white">
            ITU Morse Quick-Reference Sheet
          </h2>
          <span className="font-mono text-[11px] text-zinc-500">
            TAP ANY GLYPH TO HEAR &amp; APPEND
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-9">
          {MORSE_CHEAT_SHEET.map((entry) => (
            <button
              key={entry.symbol}
              type="button"
              onClick={() => handleCheatTap(entry.code)}
              className="flex min-h-14 flex-col items-center justify-center rounded-xl border border-white/[0.07] bg-[#111111] px-2 py-2 transition-colors hover:border-white/[0.25] hover:bg-white/[0.06]"
            >
              <span className="text-sm font-semibold text-white">
                {entry.symbol}
              </span>
              <span className="mt-0.5 font-mono text-[11px] tracking-widest text-zinc-400">
                {entry.code}
              </span>
            </button>
          ))}
        </div>
      </ObsidianCard>
    </div>
  );
}
