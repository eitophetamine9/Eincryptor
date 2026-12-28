"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Compass, X } from "lucide-react";
import { useEffect } from "react";
import { WALKTHROUGH_STEPS } from "@/data/walkthrough";
import type { WalkthroughController } from "@/hooks/useWalkthrough";

interface WalkthroughOverlayProps {
  readonly controller: WalkthroughController;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export function WalkthroughOverlay({ controller }: WalkthroughOverlayProps) {
  const prefersReduced = useReducedMotion();
  const { isOpen, stepIndex, close, next, prev, goTo } = controller;
  const step = WALKTHROUGH_STEPS[stepIndex];
  const total = WALKTHROUGH_STEPS.length;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === total - 1;

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (document.getElementById("bgm-popover") !== null) {
          return;
        }
        event.preventDefault();
        close(true);
        return;
      }
      if (
        isEditableTarget(event.target) ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        next();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        prev();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [close, isOpen, next, prev]);

  if (!isOpen || !step) {
    return null;
  }

  const progressPct = Math.round(((stepIndex + 1) / total) * 100);

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby="walkthrough-step-title"
      className="fixed right-3 bottom-20 left-3 z-50 mx-auto max-w-md md:right-6 md:bottom-6 md:left-auto md:mx-0 md:w-[410px]"
    >
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.14] bg-[#0a0a0a]/96 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.95)] backdrop-blur-2xl">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent" />

        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] text-zinc-400 uppercase">
            <Compass className="h-3.5 w-3.5 text-[#4ade80]" aria-hidden="true" />
            <span>{step.badge}</span>
            <span className="text-zinc-600">
              ({stepIndex + 1}/{total})
            </span>
          </div>
          <button
            type="button"
            onClick={() => close(true)}
            aria-label="Close walkthrough tutorial"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/[0.08] bg-[#111111] text-zinc-400 transition-colors hover:border-white/[0.2] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-zinc-900">
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full rounded-full bg-white transition-all duration-300"
          />
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step.id}
            initial={prefersReduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
            transition={{ duration: prefersReduced ? 0 : 0.18 }}
            className="mt-4 space-y-3"
          >
            <h2
              id="walkthrough-step-title"
              className="text-lg font-semibold tracking-[-0.03em] text-white"
            >
              {step.title}
            </h2>

            <p className="text-xs leading-relaxed text-zinc-300 sm:text-sm">
              {step.summary}
            </p>

            <ul className="space-y-1.5 rounded-2xl border border-white/[0.07] bg-[#111111] p-3 text-xs text-zinc-300">
              {step.tips.map((tip, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-zinc-400" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {step.examples.map((example) => (
                <div
                  key={example.label}
                  className="rounded-xl border border-white/[0.06] bg-black/70 px-3 py-2 font-mono text-[10px]"
                >
                  <span className="text-zinc-500 uppercase">{example.label}</span>
                  <p className="mt-0.5 truncate text-zinc-200">
                    {example.sample}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="mt-4 flex flex-col gap-3 border-t border-white/[0.06] pt-3 sm:flex-row sm:items-center sm:justify-between">
          <nav
            className="flex items-center justify-center gap-0.5 sm:justify-start"
            aria-label="Walkthrough steps"
          >
            {WALKTHROUGH_STEPS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                aria-current={idx === stepIndex ? "step" : undefined}
                aria-label={`Go to step ${idx + 1}: ${item.title}`}
                onClick={() => goTo(idx)}
                className="flex min-h-11 min-w-6 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-white"
              >
                <span
                  className={[
                    "block h-1.5 rounded-full transition-all",
                    idx === stepIndex ? "w-4 bg-white" : "w-1.5 bg-zinc-700 hover:bg-zinc-500",
                  ].join(" ")}
                />
              </button>
            ))}
          </nav>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={prev}
              disabled={isFirst}
              aria-label="Previous walkthrough step"
              className="inline-flex min-h-11 items-center gap-1 rounded-full border border-white/[0.1] px-3.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/[0.24] hover:text-white disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>
            <button
              type="button"
              onClick={next}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-black transition-transform hover:bg-zinc-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {isLast ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Finish
                </>
              ) : (
                <>
                  Next
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
