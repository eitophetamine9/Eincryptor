import { afterEach, describe, expect, it, vi } from "vitest";
import { MorseAudioSynth } from "@/lib/morse-audio";

interface MockOscillator {
  type: string;
  frequency: { setValueAtTime: ReturnType<typeof vi.fn> };
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  startedAt: number | null;
  stoppedAt: number | null;
  cancelled: boolean;
}

function installMockAudioWindow() {
  const oscillators: MockOscillator[] = [];
  const timers = new Map<number, () => void>();
  let nextTimerId = 1;

  class FakeAudioContext {
    public currentTime = 0;
    public state: AudioContextState = "running";
    public destination = {};

    public createOscillator() {
      const osc: MockOscillator = {
        type: "sine",
        frequency: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn((when?: number) => {
          osc.startedAt = when ?? 0;
        }),
        stop: vi.fn((when?: number) => {
          if (when === undefined) {
            osc.cancelled = true;
          } else {
            osc.stoppedAt = when;
          }
        }),
        startedAt: null,
        stoppedAt: null,
        cancelled: false,
      };
      oscillators.push(osc);
      return osc;
    }

    public createGain() {
      return {
        gain: {
          value: 0.2,
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
          cancelScheduledValues: vi.fn(),
        },
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
    }

    public resume() {
      return Promise.resolve();
    }

    public close() {
      return Promise.resolve();
    }
  }

  vi.stubGlobal("window", {
    AudioContext: FakeAudioContext,
    setTimeout: (fn: () => void) => {
      const id = nextTimerId;
      nextTimerId += 1;
      timers.set(id, fn);
      return id;
    },
    clearTimeout: (id: number) => {
      timers.delete(id);
    },
  });

  return { oscillators, timers };
}

describe("MorseAudioSynth playback queue", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses exact ITU 7-unit word gaps and cancels all scheduled oscillators on stopQueue", () => {
    const { oscillators } = installMockAudioWindow();
    const synth = new MorseAudioSynth();

    synth.playSequence(". / .", 100);
    expect(oscillators).toHaveLength(2);
    const firstEnd = (oscillators[0]?.startedAt ?? 0) + 0.1;
    const secondStart = oscillators[1]?.startedAt ?? 0;
    expect(secondStart - firstEnd).toBeCloseTo(0.7, 5);

    synth.stopQueue();
    expect(oscillators.every((osc) => osc.cancelled)).toBe(true);
    synth.dispose();
  });

  it("stops scheduled oscillators immediately when muted", () => {
    const { oscillators } = installMockAudioWindow();
    const synth = new MorseAudioSynth();

    synth.playSequence("... --- ...", 75);
    expect(oscillators).toHaveLength(9);

    synth.setMuted(true);
    expect(oscillators.every((osc) => osc.cancelled)).toBe(true);
    synth.dispose();
  });
});
