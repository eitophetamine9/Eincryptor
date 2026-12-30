import { afterEach, describe, expect, it, vi } from "vitest";
import { MATRIX_COLUMNS } from "@/components/layout/BinaryPulseBackdrop";
import {
  WALKTHROUGH_STEPS,
  verifyWalkthroughTryAnswer,
} from "@/data/walkthrough";
import {
  WALKTHROUGH_PROGRESS_STORAGE_KEY,
  WALKTHROUGH_STORAGE_KEY,
  buildStepStatuses,
  clampStepIndex,
  countTriedSteps,
  isValidWalkthroughStepId,
  markProgressSkipped,
  markProgressTried,
  readWalkthroughCompleted,
  readWalkthroughProgress,
  writeWalkthroughCompleted,
  writeWalkthroughProgress,
} from "@/hooks/useWalkthrough";
import { NAV_ITEMS } from "@/types/navigation";

describe("Matrix binary backdrop and dynamic walkthrough tutorial", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defines vertical Matrix binary columns containing strictly 0 and 1 bits", () => {
    expect(MATRIX_COLUMNS.length).toBeGreaterThanOrEqual(10);
    for (const column of MATRIX_COLUMNS) {
      expect(column.bits.length).toBeGreaterThanOrEqual(12);
      for (const bit of column.bits) {
        expect(bit === "0" || bit === "1").toBe(true);
      }
    }
  });

  it("covers every navigation tab across walkthrough steps with unique IDs", () => {
    const validTabs = new Set(NAV_ITEMS.map((item) => item.id));
    const coveredTabs = new Set<string>();
    const ids = new Set<string>();

    for (const step of WALKTHROUGH_STEPS) {
      expect(validTabs.has(step.tab)).toBe(true);
      expect(ids.has(step.id)).toBe(false);
      ids.add(step.id);
      coveredTabs.add(step.tab);
      expect(step.tips.length).toBeGreaterThanOrEqual(2);
      expect(step.examples.length).toBeGreaterThanOrEqual(2);
    }

    for (const tab of validTabs) {
      expect(coveredTabs.has(tab)).toBe(true);
    }
  });

  it("defines area labels and verifiable hands-on try challenges on every step", () => {
    const copyableSteps = new Set([
      "substitution",
      "runic-railfence",
      "encodings",
      "morse-dtmf",
    ]);

    for (const step of WALKTHROUGH_STEPS) {
      expect(step.areaLabel.trim().length).toBeGreaterThan(0);
      expect(step.tryChallenge.prompt.trim().length).toBeGreaterThan(0);
      expect(step.tryChallenge.sampleInput.trim().length).toBeGreaterThan(0);
      expect(step.tryChallenge.inputLabel.trim().length).toBeGreaterThan(0);
      expect(step.tryChallenge.placeholder.trim().length).toBeGreaterThan(0);
      expect(step.tryChallenge.hint.trim().length).toBeGreaterThan(0);
      expect(step.tryChallenge.successNote.trim().length).toBeGreaterThan(0);
      expect(step.tryChallenge.acceptedAnswers.length).toBeGreaterThan(0);
      expect(Boolean(step.tryChallenge.copyable)).toBe(
        copyableSteps.has(step.id)
      );

      const primaryAnswer = step.tryChallenge.acceptedAnswers[0];
      expect(primaryAnswer).toBeDefined();
      if (primaryAnswer !== undefined) {
        expect(verifyWalkthroughTryAnswer(step, primaryAnswer)).toBe(true);
        expect(
          verifyWalkthroughTryAnswer(
            step,
            `  ${primaryAnswer.toLowerCase()}!  `
          )
        ).toBe(true);
      }

      expect(verifyWalkthroughTryAnswer(step, "")).toBe(false);
      expect(verifyWalkthroughTryAnswer(step, "   ---   ")).toBe(false);
      expect(verifyWalkthroughTryAnswer(step, "COMPLETELY WRONG 999")).toBe(
        false
      );
    }

    const logicStep = WALKTHROUGH_STEPS.find((step) => step.id === "logic-lab");
    expect(logicStep).toBeDefined();
    if (logicStep) {
      expect(
        verifyWalkthroughTryAnswer(logicStep, "N 51° 30' / LOCK-492")
      ).toBe(true);
      expect(verifyWalkthroughTryAnswer(logicStep, "N 51 30 LOCK 492")).toBe(
        true
      );
    }

    const graderStep = WALKTHROUGH_STEPS.find((step) => step.id === "grader");
    expect(graderStep).toBeDefined();
    if (graderStep) {
      expect(verifyWalkthroughTryAnswer(graderStep, "IN_SCOPE")).toBe(false);
      expect(verifyWalkthroughTryAnswer(graderStep, "REFUSED")).toBe(true);
      expect(verifyWalkthroughTryAnswer(graderStep, "OUT OF SCOPE")).toBe(true);
      expect(verifyWalkthroughTryAnswer(graderStep, "FALSE")).toBe(true);
    }
  });

  it("clamps step indices safely across invalid and fractional totals", () => {
    expect(clampStepIndex(-5, 8)).toBe(0);
    expect(clampStepIndex(99, 8)).toBe(7);
    expect(clampStepIndex(3.7, 8)).toBe(3);
    expect(clampStepIndex(5, 3.9)).toBe(2);
    expect(clampStepIndex(Number.NaN, 8)).toBe(0);
    expect(clampStepIndex(1, Number.NaN)).toBe(0);
    expect(clampStepIndex(1, Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampStepIndex(1, 0)).toBe(0);

    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
      },
    });

    expect(readWalkthroughCompleted()).toBe(false);
    writeWalkthroughCompleted();
    expect(store.get(WALKTHROUGH_STORAGE_KEY)).toBe("1");
    expect(readWalkthroughCompleted()).toBe(true);

    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => {
          throw new Error("SecurityError");
        },
        setItem: () => {
          throw new Error("SecurityError");
        },
      },
    });
    expect(readWalkthroughCompleted()).toBe(false);
    expect(() => writeWalkthroughCompleted()).not.toThrow();
  });

  it("persists per-step progress and filters prototype pollution or corrupt JSON", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
      },
    });

    expect(readWalkthroughProgress()).toEqual({});

    writeWalkthroughProgress({
      substitution: "tried",
      "morse-dtmf": "skipped",
    });
    expect(store.has(WALKTHROUGH_PROGRESS_STORAGE_KEY)).toBe(true);
    expect(readWalkthroughProgress()).toEqual({
      substitution: "tried",
      "morse-dtmf": "skipped",
    });

    store.set(WALKTHROUGH_PROGRESS_STORAGE_KEY, "{not-valid-json");
    expect(readWalkthroughProgress()).toEqual({});

    store.set(
      WALKTHROUGH_PROGRESS_STORAGE_KEY,
      '{"workspace":"tried","invalidStatus":"completed","numberValue":42,"unknownStep":"tried","__proto__":"tried","constructor":"tried","prototype":"tried"}'
    );
    const sanitized = readWalkthroughProgress();
    expect(sanitized).toEqual({
      workspace: "tried",
    });
    expect(Object.prototype.hasOwnProperty.call(sanitized, "__proto__")).toBe(
      false
    );
    expect(
      Object.prototype.hasOwnProperty.call(sanitized, "constructor")
    ).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sanitized, "prototype")).toBe(
      false
    );

    store.set(WALKTHROUGH_PROGRESS_STORAGE_KEY, JSON.stringify(["tried"]));
    expect(readWalkthroughProgress()).toEqual({});

    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => {
          throw new Error("QuotaExceededError");
        },
        setItem: () => {
          throw new Error("QuotaExceededError");
        },
      },
    });
    expect(readWalkthroughProgress()).toEqual({});
    expect(() =>
      writeWalkthroughProgress({ substitution: "tried" })
    ).not.toThrow();
  });

  it("applies pure walkthrough step status transitions and counts tried steps", () => {
    expect(isValidWalkthroughStepId("workspace")).toBe(true);
    expect(isValidWalkthroughStepId("nonexistent-step")).toBe(false);

    const initialStatuses = buildStepStatuses({});
    for (const step of WALKTHROUGH_STEPS) {
      expect(initialStatuses[step.id]).toBe("pending");
    }
    expect(countTriedSteps({})).toBe(0);

    const afterSkip = markProgressSkipped({}, "substitution");
    expect(afterSkip).toEqual({ substitution: "skipped" });

    const afterTry = markProgressTried(afterSkip, "substitution");
    expect(afterTry).toEqual({ substitution: "tried" });
    expect(countTriedSteps(afterTry)).toBe(1);

    const afterSkipOnTried = markProgressSkipped(afterTry, "substitution");
    expect(afterSkipOnTried).toBe(afterTry);
    expect(afterSkipOnTried["substitution"]).toBe("tried");

    const afterUnknownTry = markProgressTried(afterTry, "unknown-step");
    expect(afterUnknownTry).toBe(afterTry);

    const afterUnknownSkip = markProgressSkipped(afterTry, "unknown-step");
    expect(afterUnknownSkip).toBe(afterTry);

    const mergedStatuses = buildStepStatuses({
      workspace: "skipped",
      substitution: "tried",
    });
    expect(mergedStatuses["workspace"]).toBe("skipped");
    expect(mergedStatuses["substitution"]).toBe("tried");
    expect(mergedStatuses["grader"]).toBe("pending");
  });
});
