"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  FlaskConical,
  Lightbulb,
  Maximize2,
  Minimize2,
  Minus,
  SkipForward,
  X,
} from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  WALKTHROUGH_STEPS,
  verifyWalkthroughTryAnswer,
  type WalkthroughStep,
} from "@/data/walkthrough";
import type {
  WalkthroughController,
  WalkthroughStepStatus,
} from "@/hooks/useWalkthrough";

interface WalkthroughOverlayProps {
  readonly controller: WalkthroughController;
}

interface WalkthroughTrySectionProps {
  readonly step: WalkthroughStep;
  readonly currentStatus: WalkthroughStepStatus;
  readonly onSolved: (stepId: string) => void;
  readonly onMinimize: () => void;
  readonly onAnnounce: (message: string) => void;
}

type TryFeedbackState = "idle" | "correct" | "incorrect" | "empty";
type CopyState = "idle" | "copied" | "failed";

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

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

function isFocusInsideDialogOrBody(dialogNode: HTMLElement | null): boolean {
  const active = document.activeElement;
  if (
    active === null ||
    active === document.body ||
    active === document.documentElement
  ) {
    return true;
  }
  return dialogNode !== null && dialogNode.contains(active);
}

function WalkthroughTrySection({
  step,
  currentStatus,
  onSolved,
  onMinimize,
  onAnnounce,
}: WalkthroughTrySectionProps) {
  const tryInputId = useId();
  const tryPanelId = useId();
  const hintId = useId();
  const feedbackId = useId();

  const [isTryOpen, setIsTryOpen] = useState<boolean>(false);
  const [answerInput, setAnswerInput] = useState<string>("");
  const [feedback, setFeedback] = useState<TryFeedbackState>("idle");
  const [showHint, setShowHint] = useState<boolean>(false);
  const [copyState, setCopyState] = useState<CopyState>("idle");

  const isActiveRef = useRef<boolean>(true);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    isActiveRef.current = true;
    return () => {
      isActiveRef.current = false;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const scheduleCopyReset = () => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      if (isActiveRef.current) {
        setCopyState("idle");
      }
      copyTimerRef.current = null;
    }, 2000);
  };

  const handleCopySample = async () => {
    try {
      if (
        !navigator.clipboard ||
        typeof navigator.clipboard.writeText !== "function"
      ) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(step.tryChallenge.sampleInput);
      if (!isActiveRef.current) {
        return;
      }
      setCopyState("copied");
      onAnnounce("Sample input copied to clipboard.");
      scheduleCopyReset();
    } catch {
      if (!isActiveRef.current) {
        return;
      }
      setCopyState("failed");
      onAnnounce("Clipboard copy failed. Select the sample text to copy.");
      scheduleCopyReset();
    }
  };

  const handleVerifyAnswer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (answerInput.trim().length === 0) {
      setFeedback("empty");
      return;
    }
    if (verifyWalkthroughTryAnswer(step, answerInput)) {
      setFeedback("correct");
      onSolved(step.id);
    } else {
      setFeedback("incorrect");
    }
  };

  const hasVisibleFeedback =
    feedback !== "idle" || (feedback === "idle" && currentStatus === "tried");
  const describedByTokens: string[] = [];
  if (hasVisibleFeedback) {
    describedByTokens.push(feedbackId);
  }
  if (showHint) {
    describedByTokens.push(hintId);
  }
  const inputDescribedBy =
    describedByTokens.length > 0 ? describedByTokens.join(" ") : undefined;

  return (
    <div className="rounded-2xl border border-white/[0.12] bg-[#111111] p-2.5">
      <button
        type="button"
        onClick={() => setIsTryOpen((openState) => !openState)}
        aria-expanded={isTryOpen}
        aria-controls={isTryOpen ? tryPanelId : undefined}
        className={[
          "flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-2.5 text-left text-xs font-semibold text-white transition-colors hover:bg-white/[0.06]",
          FOCUS_RING,
        ].join(" ")}
      >
        <span className="inline-flex items-center gap-2">
          <FlaskConical
            className="h-4 w-4 shrink-0 text-[#4ade80]"
            aria-hidden="true"
          />
          <span>
            {isTryOpen
              ? "Hide Try It Lab"
              : currentStatus === "tried"
                ? "Try This Area Again"
                : "Try This Area"}
          </span>
        </span>
        {isTryOpen ? (
          <ChevronUp
            className="h-4 w-4 shrink-0 text-zinc-300"
            aria-hidden="true"
          />
        ) : (
          <ChevronDown
            className="h-4 w-4 shrink-0 text-zinc-300"
            aria-hidden="true"
          />
        )}
      </button>

      {isTryOpen ? (
        <div
          id={tryPanelId}
          className="mt-2.5 space-y-3 border-t border-white/[0.08] px-1 pt-3"
        >
          <p className="text-xs leading-relaxed text-zinc-200">
            {step.tryChallenge.prompt}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.1] bg-black px-3 py-2">
            <code className="min-w-0 flex-1 break-all font-mono text-xs text-emerald-200 select-all">
              {step.tryChallenge.sampleInput}
            </code>
            {step.tryChallenge.copyable ? (
              <button
                type="button"
                onClick={() => {
                  void handleCopySample();
                }}
                className={[
                  "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.14] bg-[#141414] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.28] hover:text-white",
                  FOCUS_RING,
                ].join(" ")}
              >
                {copyState === "copied" ? (
                  <>
                    <Check
                      className="h-3.5 w-3.5 text-[#4ade80]"
                      aria-hidden="true"
                    />
                    Copied
                  </>
                ) : copyState === "failed" ? (
                  <>
                    <Copy className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                    Select to Copy
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onMinimize}
            className={[
              "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.16] bg-[#161616] px-3 text-xs font-medium text-zinc-100 transition-colors hover:border-white/[0.3] hover:bg-white/[0.08]",
              FOCUS_RING,
            ].join(" ")}
          >
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            Hide Card to Use Lab
          </button>

          <form onSubmit={handleVerifyAnswer} className="space-y-2.5">
            <div className="space-y-1.5">
              <label
                htmlFor={tryInputId}
                className="block text-xs font-medium text-zinc-200"
              >
                {step.tryChallenge.inputLabel}
              </label>
              <input
                id={tryInputId}
                type="text"
                value={answerInput}
                onChange={(event) => {
                  setAnswerInput(event.target.value);
                  if (feedback !== "idle") {
                    setFeedback("idle");
                  }
                }}
                placeholder={step.tryChallenge.placeholder}
                aria-invalid={feedback === "incorrect" || feedback === "empty"}
                aria-describedby={inputDescribedBy}
                autoComplete="off"
                spellCheck={false}
                className={[
                  "min-h-11 w-full min-w-0 rounded-xl border border-white/[0.16] bg-black px-3 text-base text-white placeholder:text-zinc-400 sm:text-sm",
                  FOCUS_RING,
                ].join(" ")}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className={[
                  "inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#4ade80] px-4 text-xs font-semibold text-black transition-colors hover:bg-emerald-300",
                  FOCUS_RING,
                ].join(" ")}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Check Answer
              </button>
              <button
                type="button"
                onClick={() => setShowHint((prevHint) => !prevHint)}
                aria-expanded={showHint}
                aria-controls={showHint ? hintId : undefined}
                className={[
                  "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.14] bg-[#161616] px-3.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.28] hover:text-white",
                  FOCUS_RING,
                ].join(" ")}
              >
                <Lightbulb
                  className="h-3.5 w-3.5 text-amber-300"
                  aria-hidden="true"
                />
                {showHint ? "Hide Hint" : "Show Hint"}
              </button>
            </div>
          </form>

          {showHint ? (
            <div
              id={hintId}
              className="rounded-xl border border-amber-300/30 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-100"
            >
              {step.tryChallenge.hint}
            </div>
          ) : null}

          <div id={feedbackId} aria-live="polite" className="min-h-1">
            {feedback === "correct" ||
            (feedback === "idle" && currentStatus === "tried") ? (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/12 px-3 py-2 text-xs leading-relaxed text-emerald-100">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#4ade80]"
                  aria-hidden="true"
                />
                <div>
                  <span className="mr-1.5 inline-block rounded bg-emerald-400/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
                    TRIED
                  </span>
                  <span>{step.tryChallenge.successNote}</span>
                </div>
              </div>
            ) : feedback === "incorrect" ? (
              <p className="rounded-xl border border-rose-400/40 bg-rose-500/12 px-3 py-2 text-xs leading-relaxed text-rose-100">
                That answer does not match yet. Hide this card to run the sample
                in the active lab, or show a hint.
              </p>
            ) : feedback === "empty" ? (
              <p className="rounded-xl border border-amber-300/35 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-100">
                Enter your decoded result before checking.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function WalkthroughOverlay({ controller }: WalkthroughOverlayProps) {
  const prefersReduced = useReducedMotion();
  const {
    isOpen,
    isMinimized,
    stepIndex,
    stepStatuses,
    triedCount,
    close,
    next,
    prev,
    goTo,
    skipStep,
    skipTour,
    markStepTried,
    setMinimized,
  } = controller;

  const step = WALKTHROUGH_STEPS[stepIndex];
  const total = WALKTHROUGH_STEPS.length;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === total - 1;

  const [liveAnnouncement, setLiveAnnouncement] = useState<string>("");

  const dialogRef = useRef<HTMLElement | null>(null);
  const resumeButtonRef = useRef<HTMLButtonElement | null>(null);
  const areaButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const triggerFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef<boolean>(false);
  const wasMinimizedRef = useRef<boolean>(false);

  useEffect(() => {
    const previouslyOpen = wasOpenRef.current;
    const previouslyMinimized = wasMinimizedRef.current;
    wasOpenRef.current = isOpen;
    wasMinimizedRef.current = isMinimized;

    if (!previouslyOpen && isOpen) {
      triggerFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      if (isMinimized) {
        resumeButtonRef.current?.focus({ preventScroll: true });
      } else {
        dialogRef.current?.focus({ preventScroll: true });
      }
      return;
    }

    if (previouslyOpen && !isOpen) {
      const returnTarget = triggerFocusRef.current;
      triggerFocusRef.current = null;
      if (returnTarget && returnTarget.isConnected) {
        returnTarget.focus({ preventScroll: true });
      }
      return;
    }

    if (isOpen && !previouslyMinimized && isMinimized) {
      resumeButtonRef.current?.focus({ preventScroll: true });
      return;
    }

    if (isOpen && previouslyMinimized && !isMinimized) {
      dialogRef.current?.focus({ preventScroll: true });
    }
  }, [isMinimized, isOpen]);

  useEffect(() => {
    if (!isOpen || !step) {
      return;
    }
    setLiveAnnouncement(
      `Tutorial step ${stepIndex + 1} of ${total}: ${step.title}`
    );
  }, [isOpen, step, stepIndex, total]);

  useEffect(() => {
    if (!isOpen || isMinimized) {
      return;
    }
    const activeButton = areaButtonRefs.current[stepIndex];
    if (activeButton && typeof activeButton.scrollIntoView === "function") {
      activeButton.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth",
        inline: "center",
        block: "nearest",
      });
    }
  }, [isMinimized, isOpen, prefersReduced, stepIndex]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isMinimized) {
        return;
      }
      if (!isFocusInsideDialogOrBody(dialogRef.current)) {
        return;
      }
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
        if (!isLast) {
          event.preventDefault();
          next();
        }
      } else if (event.key === "ArrowLeft") {
        if (!isFirst) {
          event.preventDefault();
          prev();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [close, isFirst, isLast, isMinimized, isOpen, next, prev]);

  if (!isOpen || !step) {
    return null;
  }

  const currentStatus: WalkthroughStepStatus =
    stepStatuses[step.id] ?? "pending";
  const progressPct = Math.round(((stepIndex + 1) / total) * 100);

  if (isMinimized) {
    return (
      <aside
        role="region"
        aria-label="Minimized tutorial dock"
        className="fixed right-3 bottom-20 z-50 max-w-[calc(100vw-1.5rem)] lg:right-6 lg:bottom-6"
      >
        <div aria-live="polite" className="sr-only">
          {liveAnnouncement}
        </div>
        <div className="flex items-center gap-2 rounded-full border border-white/[0.18] bg-[#0a0a0a]/96 p-1.5 shadow-[0_18px_56px_rgba(0,0,0,0.92)] backdrop-blur-2xl">
          <button
            ref={resumeButtonRef}
            type="button"
            onClick={() => setMinimized(false)}
            className={[
              "inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full bg-white px-3.5 text-xs font-semibold text-black transition-colors hover:bg-zinc-200",
              FOCUS_RING,
            ].join(" ")}
          >
            <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              Step {stepIndex + 1}/{total} · {step.areaLabel} — Resume
            </span>
          </button>
          <button
            type="button"
            onClick={skipStep}
            aria-label={`Skip ${step.areaLabel} step`}
            title="Skip Step"
            className={[
              "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-white/[0.14] bg-[#111111] text-zinc-200 transition-colors hover:border-white/[0.28] hover:text-white",
              FOCUS_RING,
            ].join(" ")}
          >
            <SkipForward className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-labelledby="walkthrough-step-title"
      className="fixed right-3 bottom-20 left-3 z-50 mx-auto max-w-md focus:outline-none lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0 lg:w-[420px]"
    >
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      <div className="relative flex max-h-[calc(100dvh-9.5rem)] flex-col overflow-hidden rounded-3xl border border-white/[0.16] bg-[#0a0a0a]/96 p-4 shadow-[0_24px_80px_rgba(0,0,0,0.95)] backdrop-blur-2xl sm:p-5 lg:max-h-[calc(100dvh-3rem)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent" />

        <div className="flex shrink-0 flex-nowrap items-center justify-between gap-2">
          <div className="inline-flex min-w-0 flex-1 items-center gap-1.5 font-mono text-[11px] tracking-[0.12em] text-zinc-300 uppercase">
            <Compass
              className="h-3.5 w-3.5 shrink-0 text-[#4ade80]"
              aria-hidden="true"
            />
            <span className="truncate">{step.badge}</span>
            <span className="shrink-0 text-zinc-400">
              ({stepIndex + 1}/{total})
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={skipTour}
              className={[
                "inline-flex min-h-11 shrink-0 items-center rounded-full border border-white/[0.12] bg-[#111111] px-3 text-xs font-medium whitespace-nowrap text-zinc-200 transition-colors hover:border-white/[0.26] hover:text-white",
                FOCUS_RING,
              ].join(" ")}
            >
              Skip Tour
            </button>
            <button
              type="button"
              onClick={() => close(true)}
              aria-label="Close walkthrough tutorial"
              className={[
                "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-[#111111] text-zinc-300 transition-colors hover:border-white/[0.26] hover:text-white",
                FOCUS_RING,
              ].join(" ")}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-2 flex shrink-0 items-center gap-2">
          <div
            role="progressbar"
            aria-label="Tutorial progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
            className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-900"
          >
            <div
              style={{ width: `${progressPct}%` }}
              className="h-full rounded-full bg-white transition-[width] duration-300 motion-reduce:transition-none"
            />
          </div>
          {triedCount > 0 ? (
            <span className="shrink-0 font-mono text-[11px] text-emerald-300">
              {triedCount}/{total} tried
            </span>
          ) : null}
        </div>

        <div className="relative mt-2.5 shrink-0">
          <nav
            aria-label="Tutorial areas"
            className="flex items-center gap-2 overflow-x-auto pr-7 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {WALKTHROUGH_STEPS.map((item, idx) => {
              const isActive = idx === stepIndex;
              const status: WalkthroughStepStatus =
                stepStatuses[item.id] ?? "pending";
              return (
                <button
                  key={item.id}
                  ref={(node) => {
                    areaButtonRefs.current[idx] = node;
                  }}
                  type="button"
                  aria-current={isActive ? "step" : undefined}
                  aria-label={`Jump to ${item.areaLabel}: ${item.title} (${status})`}
                  onClick={() => goTo(idx)}
                  className={[
                    "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium whitespace-nowrap transition-colors",
                    FOCUS_RING,
                    isActive
                      ? "bg-white text-black"
                      : status === "tried"
                        ? "border border-emerald-400/40 bg-emerald-500/12 text-emerald-200 hover:border-emerald-400/70"
                        : status === "skipped"
                          ? "border border-white/[0.1] bg-[#111111] text-zinc-400 hover:border-white/[0.24] hover:text-zinc-200"
                          : "border border-white/[0.12] bg-[#111111] text-zinc-200 hover:border-white/[0.28] hover:text-white",
                  ].join(" ")}
                >
                  {status === "tried" ? (
                    <Check
                      className={[
                        "h-3.5 w-3.5 shrink-0",
                        isActive ? "text-emerald-700" : "text-[#4ade80]",
                      ].join(" ")}
                      aria-hidden="true"
                    />
                  ) : status === "skipped" ? (
                    <Minus
                      className={[
                        "h-3.5 w-3.5 shrink-0",
                        isActive ? "text-zinc-600" : "text-zinc-400",
                      ].join(" ")}
                      aria-hidden="true"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className={[
                        "h-1.5 w-1.5 shrink-0 rounded-full",
                        isActive ? "bg-black" : "bg-zinc-400",
                      ].join(" ")}
                    />
                  )}
                  <span>{item.areaLabel}</span>
                </button>
              );
            })}
          </nav>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#0a0a0a] to-transparent"
          />
        </div>

        <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-0.5">
          <AnimatePresence mode="wait">
            <motion.div
              key={step.id}
              initial={prefersReduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
              transition={{ duration: prefersReduced ? 0 : 0.18 }}
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="walkthrough-step-title"
                  className="text-base font-semibold tracking-[-0.02em] text-white sm:text-lg"
                >
                  {step.title}
                </h2>
                {currentStatus === "tried" ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-200">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    TRIED
                  </span>
                ) : currentStatus === "skipped" ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.14] bg-[#141414] px-2.5 py-0.5 font-mono text-[11px] text-zinc-300">
                    SKIPPED
                  </span>
                ) : null}
              </div>

              <p className="text-xs leading-relaxed text-zinc-300 sm:text-sm">
                {step.summary}
              </p>

              <WalkthroughTrySection
                key={step.id}
                step={step}
                currentStatus={currentStatus}
                onSolved={markStepTried}
                onMinimize={() => setMinimized(true)}
                onAnnounce={setLiveAnnouncement}
              />

              <ul className="space-y-1.5 rounded-2xl border border-white/[0.08] bg-[#111111] p-3 text-xs text-zinc-200">
                {step.tips.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-zinc-300" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {step.examples.map((example) => (
                  <div
                    key={example.label}
                    className="rounded-xl border border-white/[0.08] bg-black/80 px-3 py-2 font-mono text-[11px]"
                  >
                    <span className="text-zinc-400 uppercase">
                      {example.label}
                    </span>
                    <p className="mt-0.5 break-words text-zinc-100">
                      {example.sample}
                    </p>
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-3 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={prev}
              disabled={isFirst}
              aria-label="Back to previous walkthrough step"
              className={[
                "inline-flex min-h-11 items-center gap-1 rounded-full border border-white/[0.14] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.28] hover:text-white disabled:opacity-40",
                FOCUS_RING,
              ].join(" ")}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>

            <button
              type="button"
              onClick={skipStep}
              className={[
                "inline-flex min-h-11 items-center gap-1 rounded-full border border-white/[0.14] bg-[#111111] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.28] hover:text-white",
                FOCUS_RING,
              ].join(" ")}
            >
              <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
              Skip Step
            </button>
          </div>

          <button
            type="button"
            onClick={next}
            className={[
              "inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-black transition-transform hover:bg-zinc-200 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100",
              FOCUS_RING,
            ].join(" ")}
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
    </aside>
  );
}
