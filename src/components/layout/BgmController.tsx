"use client";

import { Music2, Pause, Play, SlidersHorizontal, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDetectiveBgm } from "@/hooks/useDetectiveBgm";
import { DEFAULT_BGM_VOLUME } from "@/lib/bgm-prefs";

export function BgmController() {
  const { isPlaying, volume, error, togglePlay, setVolume } = useDetectiveBgm();
  const [open, setOpen] = useState<boolean>(false);
  const lastNonZeroRef = useRef<number>(DEFAULT_BGM_VOLUME);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (volume > 0) {
      lastNonZeroRef.current = volume;
    }
  }, [volume]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        containerRef.current &&
        target instanceof Node &&
        !containerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleTogglePlay = () => {
    if (!isPlaying && volume === 0) {
      setVolume(lastNonZeroRef.current || DEFAULT_BGM_VOLUME);
    }
    togglePlay();
  };

  const percent = Math.round(volume * 100);

  return (
    <div ref={containerRef} className="relative flex items-center gap-1">
      <button
        type="button"
        onClick={handleTogglePlay}
        aria-pressed={isPlaying}
        aria-label={isPlaying ? "Pause detective noir BGM" : "Play detective noir BGM"}
        className={[
          "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full border px-2.5 font-mono text-[11px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white xl:px-3",
          isPlaying
            ? "border-white/30 bg-white text-black hover:bg-zinc-200"
            : "border-white/[0.08] bg-[#111111] text-zinc-300 hover:border-white/[0.2] hover:text-white",
        ].join(" ")}
      >
        {isPlaying ? (
          <Pause className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Music2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        <span className="hidden sm:inline lg:hidden xl:inline">
          {isPlaying ? "NOIR ON" : "BGM"}
        </span>
      </button>

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="bgm-popover"
        aria-haspopup="dialog"
        aria-label="Adjust detective BGM volume"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/[0.08] bg-[#111111] text-zinc-400 transition-colors hover:border-white/[0.2] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {open ? (
        <div
          id="bgm-popover"
          role="dialog"
          aria-label="Detective BGM Controls"
          className="fixed inset-x-4 top-16 z-50 rounded-2xl border border-white/[0.12] bg-[#0a0a0a]/98 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.92)] backdrop-blur-xl sm:absolute sm:inset-x-auto sm:top-13 sm:right-0 sm:w-64"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 uppercase">
                Detective Noir BGM
              </p>
              <p className="mt-0.5 text-xs font-medium text-white">
                Night on the Docks
              </p>
            </div>
            <button
              type="button"
              onClick={handleTogglePlay}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-black hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3 w-3" aria-hidden="true" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" aria-hidden="true" />
                  Play
                </>
              )}
            </button>
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between font-mono text-[11px] text-zinc-400">
              <button
                type="button"
                onClick={() =>
                  setVolume(
                    volume > 0 ? 0 : lastNonZeroRef.current || DEFAULT_BGM_VOLUME
                  )
                }
                aria-label={volume === 0 ? "Unmute BGM" : "Mute BGM"}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-zinc-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {volume === 0 ? (
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Volume</span>
              </button>
              <span className="text-white">{percent}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={percent}
              aria-label="Detective BGM volume percentage"
              onChange={(event) => setVolume(Number(event.target.value) / 100)}
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-zinc-800 accent-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-white/[0.1] bg-[#111111] px-2.5 py-2 font-mono text-[10px] text-zinc-300"
            >
              {error}
            </p>
          ) : null}

          <p className="mt-3 border-t border-white/[0.06] pt-2.5 font-mono text-[9px] leading-relaxed text-zinc-500">
            Kevin MacLeod (incompetech.com) · CC BY 4.0
          </p>
        </div>
      ) : null}
    </div>
  );
}
