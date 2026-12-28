import { afterEach, describe, expect, it, vi } from "vitest";
import { MATRIX_COLUMNS } from "@/components/layout/BinaryPulseBackdrop";
import { WALKTHROUGH_STEPS } from "@/data/walkthrough";
import {
  WALKTHROUGH_STORAGE_KEY,
  clampStepIndex,
  readWalkthroughCompleted,
  writeWalkthroughCompleted,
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

  it("clamps step indices and safely persists completion in localStorage", () => {
    expect(clampStepIndex(-5, 8)).toBe(0);
    expect(clampStepIndex(99, 8)).toBe(7);
    expect(clampStepIndex(3.7, 8)).toBe(3);
    expect(clampStepIndex(Number.NaN, 8)).toBe(0);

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
});
