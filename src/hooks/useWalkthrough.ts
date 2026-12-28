"use client";

import { useCallback, useEffect, useState } from "react";
import { WALKTHROUGH_STEPS } from "@/data/walkthrough";
import type { AppTab } from "@/types/navigation";

export const WALKTHROUGH_STORAGE_KEY = "eincryptor-walkthrough-completed";

export function clampStepIndex(index: number, total: number): number {
  if (!Number.isFinite(index) || total <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(total - 1, Math.trunc(index)));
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

export interface WalkthroughController {
  readonly isOpen: boolean;
  readonly stepIndex: number;
  readonly hasCompleted: boolean;
  readonly open: (initialStep?: number) => void;
  readonly close: (markComplete?: boolean) => void;
  readonly next: () => void;
  readonly prev: () => void;
  readonly goTo: (index: number) => void;
}

export function useWalkthrough(
  onNavigateTab: (tab: AppTab) => void
): WalkthroughController {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [hasCompleted, setHasCompleted] = useState<boolean>(true);

  useEffect(() => {
    const completed = readWalkthroughCompleted();
    setHasCompleted(completed);
    if (!completed) {
      setStepIndex(0);
      setIsOpen(true);
    }
  }, []);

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
      setStepIndex(safe);
      setIsOpen(true);
      syncStepTab(safe);
    },
    [syncStepTab]
  );

  const close = useCallback((markComplete = true) => {
    setIsOpen(false);
    if (markComplete) {
      writeWalkthroughCompleted();
      setHasCompleted(true);
    }
  }, []);

  const goTo = useCallback(
    (index: number) => {
      const safe = clampStepIndex(index, WALKTHROUGH_STEPS.length);
      setStepIndex(safe);
      syncStepTab(safe);
    },
    [syncStepTab]
  );

  const next = useCallback(() => {
    if (stepIndex >= WALKTHROUGH_STEPS.length - 1) {
      close(true);
      return;
    }
    const nextIdx = stepIndex + 1;
    setStepIndex(nextIdx);
    syncStepTab(nextIdx);
  }, [close, stepIndex, syncStepTab]);

  const prev = useCallback(() => {
    if (stepIndex <= 0) {
      return;
    }
    const prevIdx = stepIndex - 1;
    setStepIndex(prevIdx);
    syncStepTab(prevIdx);
  }, [stepIndex, syncStepTab]);

  return {
    isOpen,
    stepIndex,
    hasCompleted,
    open,
    close,
    next,
    prev,
    goTo,
  };
}
