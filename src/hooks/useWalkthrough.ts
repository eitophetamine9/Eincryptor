"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WALKTHROUGH_STEPS } from "@/data/walkthrough";
import type { AppTab } from "@/types/navigation";

export const WALKTHROUGH_STORAGE_KEY = "eincryptor-walkthrough-completed";
export const WALKTHROUGH_PROGRESS_STORAGE_KEY =
  "eincryptor-walkthrough-progress";

export type WalkthroughStepStatus = "pending" | "tried" | "skipped";
export type WalkthroughProgressMap = Record<string, "tried" | "skipped">;

const VALID_STEP_IDS: ReadonlySet<string> = new Set(
  WALKTHROUGH_STEPS.map((step) => step.id)
);

export function clampStepIndex(index: number, total: number): number {
  const safeTotal = Number.isFinite(total) ? Math.trunc(total) : 0;
  if (!Number.isFinite(index) || safeTotal <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(safeTotal - 1, Math.trunc(index)));
}

export function isValidWalkthroughStepId(stepId: string): boolean {
  return VALID_STEP_IDS.has(stepId);
}

export function markProgressTried(
  current: Readonly<WalkthroughProgressMap>,
  stepId: string
): Readonly<WalkthroughProgressMap> {
  if (!VALID_STEP_IDS.has(stepId) || current[stepId] === "tried") {
    return current;
  }
  return {
    ...current,
    [stepId]: "tried",
  };
}

export function markProgressSkipped(
  current: Readonly<WalkthroughProgressMap>,
  stepId: string
): Readonly<WalkthroughProgressMap> {
  if (!VALID_STEP_IDS.has(stepId)) {
    return current;
  }
  const existing = current[stepId];
  if (existing === "tried" || existing === "skipped") {
    return current;
  }
  return {
    ...current,
    [stepId]: "skipped",
  };
}

export function buildStepStatuses(
  progress: Readonly<WalkthroughProgressMap>
): Readonly<Record<string, WalkthroughStepStatus>> {
  const statuses: Record<string, WalkthroughStepStatus> = {};
  for (const step of WALKTHROUGH_STEPS) {
    const saved = progress[step.id];
    statuses[step.id] =
      saved === "tried" || saved === "skipped" ? saved : "pending";
  }
  return statuses;
}

export function countTriedSteps(
  progress: Readonly<WalkthroughProgressMap>
): number {
  let count = 0;
  for (const step of WALKTHROUGH_STEPS) {
    if (progress[step.id] === "tried") {
      count += 1;
    }
  }
  return count;
}

export function readWalkthroughCompleted(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.localStorage.getItem(WALKTHROUGH_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeWalkthroughCompleted(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(WALKTHROUGH_STORAGE_KEY, "1");
  } catch {
    return;
  }
}

export function readWalkthroughProgress(): WalkthroughProgressMap {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(WALKTHROUGH_PROGRESS_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      return {};
    }
    const sanitized: WalkthroughProgressMap = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (!VALID_STEP_IDS.has(key)) {
        continue;
      }
      if (value === "tried" || value === "skipped") {
        sanitized[key] = value;
      }
    }
    return sanitized;
  } catch {
    return {};
  }
}

export function writeWalkthroughProgress(
  progress: Readonly<WalkthroughProgressMap>
): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(
      WALKTHROUGH_PROGRESS_STORAGE_KEY,
      JSON.stringify(progress)
    );
  } catch {
    return;
  }
}

export interface WalkthroughController {
  readonly isOpen: boolean;
  readonly isMinimized: boolean;
  readonly stepIndex: number;
  readonly hasCompleted: boolean;
  readonly stepStatuses: Readonly<Record<string, WalkthroughStepStatus>>;
  readonly triedCount: number;
  readonly open: (initialStep?: number) => void;
  readonly close: (markComplete?: boolean) => void;
  readonly next: () => void;
  readonly prev: () => void;
  readonly goTo: (index: number) => void;
  readonly skipStep: () => void;
  readonly skipTour: () => void;
  readonly markStepTried: (stepId: string) => void;
  readonly setMinimized: (value: boolean) => void;
}

export function useWalkthrough(
  onNavigateTab: (tab: AppTab) => void
): WalkthroughController {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [hasCompleted, setHasCompleted] = useState<boolean>(true);
  const [progressMap, setProgressMap] = useState<
    Readonly<WalkthroughProgressMap>
  >({});

  const stepIndexRef = useRef<number>(0);
  const hasHydratedRef = useRef<boolean>(false);
  const shouldPersistProgressRef = useRef<boolean>(false);

  useEffect(() => {
    const completed = readWalkthroughCompleted();
    const savedProgress = readWalkthroughProgress();
    hasHydratedRef.current = true;
    setProgressMap(savedProgress);
    setHasCompleted(completed);
    if (!completed) {
      stepIndexRef.current = 0;
      setStepIndex(0);
      setIsMinimized(false);
      setIsOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!hasHydratedRef.current || !shouldPersistProgressRef.current) {
      return;
    }
    writeWalkthroughProgress(progressMap);
  }, [progressMap]);

  const syncStepTab = useCallback(
    (index: number) => {
      const target = WALKTHROUGH_STEPS[index];
      if (target) {
        onNavigateTab(target.tab);
      }
    },
    [onNavigateTab]
  );

  const open = useCallback(
    (initialStep = 0) => {
      const safe = clampStepIndex(initialStep, WALKTHROUGH_STEPS.length);
      stepIndexRef.current = safe;
      setStepIndex(safe);
      setIsMinimized(false);
      setIsOpen(true);
      syncStepTab(safe);
    },
    [syncStepTab]
  );

  const close = useCallback((markComplete = true) => {
    setIsOpen(false);
    setIsMinimized(false);
    if (markComplete) {
      writeWalkthroughCompleted();
      setHasCompleted(true);
    }
  }, []);

  const goTo = useCallback(
    (index: number) => {
      const safe = clampStepIndex(index, WALKTHROUGH_STEPS.length);
      stepIndexRef.current = safe;
      setStepIndex(safe);
      syncStepTab(safe);
    },
    [syncStepTab]
  );

  const next = useCallback(() => {
    const currentIdx = stepIndexRef.current;
    if (currentIdx >= WALKTHROUGH_STEPS.length - 1) {
      close(true);
      return;
    }
    const nextIdx = currentIdx + 1;
    stepIndexRef.current = nextIdx;
    setStepIndex(nextIdx);
    syncStepTab(nextIdx);
  }, [close, syncStepTab]);

  const prev = useCallback(() => {
    const currentIdx = stepIndexRef.current;
    if (currentIdx <= 0) {
      return;
    }
    const prevIdx = currentIdx - 1;
    stepIndexRef.current = prevIdx;
    setStepIndex(prevIdx);
    syncStepTab(prevIdx);
  }, [syncStepTab]);

  const markStepTried = useCallback((stepId: string) => {
    if (!VALID_STEP_IDS.has(stepId)) {
      return;
    }
    shouldPersistProgressRef.current = true;
    setProgressMap((current) => markProgressTried(current, stepId));
  }, []);

  const skipStep = useCallback(() => {
    const currentIdx = stepIndexRef.current;
    const currentStep = WALKTHROUGH_STEPS[currentIdx];
    if (currentStep) {
      shouldPersistProgressRef.current = true;
      setProgressMap((current) => markProgressSkipped(current, currentStep.id));
    }
    if (currentIdx >= WALKTHROUGH_STEPS.length - 1) {
      close(true);
      return;
    }
    const nextIdx = currentIdx + 1;
    stepIndexRef.current = nextIdx;
    setStepIndex(nextIdx);
    syncStepTab(nextIdx);
  }, [close, syncStepTab]);

  const skipTour = useCallback(() => {
    close(true);
  }, [close]);

  const setMinimized = useCallback((value: boolean) => {
    setIsMinimized(value);
  }, []);

  const stepStatuses = useMemo(
    () => buildStepStatuses(progressMap),
    [progressMap]
  );

  const triedCount = useMemo(
    () => countTriedSteps(progressMap),
    [progressMap]
  );

  return {
    isOpen,
    isMinimized,
    stepIndex,
    hasCompleted,
    stepStatuses,
    triedCount,
    open,
    close,
    next,
    prev,
    goTo,
    skipStep,
    skipTour,
    markStepTried,
    setMinimized,
  };
}
