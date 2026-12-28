export const MORSE_DASH_THRESHOLD_MS = 180;
export const MORSE_LETTER_GAP_MS = 650;

export interface MorsePlaybackCallbacks {
  readonly onSignalChange?: (active: boolean) => void;
  readonly onComplete?: () => void;
}

interface ScheduledTone {
  readonly osc: OscillatorNode;
  readonly gain: GainNode;
}

export class MorseAudioSynth {
  private ctx: AudioContext | null = null;
  private activeOsc: OscillatorNode | null = null;
  private activeGain: GainNode | null = null;
  private scheduledTones: ScheduledTone[] = [];
  private playbackTimers: number[] = [];
  private frequencyHz = 650;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") {
      return null;
    }
    if (!this.ctx) {
      const AudioCtor = window.AudioContext;
      if (!AudioCtor) {
        return null;
      }
      try {
        this.ctx = new AudioCtor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopLiveTone();
      this.stopQueue();
    }
  }

  public setFrequency(hz: number): void {
    if (Number.isFinite(hz) && hz >= 300 && hz <= 1200) {
      this.frequencyHz = hz;
    }
  }

  public startLiveTone(): void {
    if (this.muted) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) {
      return;
    }
    this.stopLiveTone();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(this.frequencyHz, ctx.currentTime);

    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.008);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();

    this.activeOsc = osc;
    this.activeGain = gain;
  }

  public stopLiveTone(): void {
    if (!this.ctx || !this.activeOsc || !this.activeGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const osc = this.activeOsc;
    const gain = this.activeGain;
    this.activeOsc = null;
    this.activeGain = null;

    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.01);
      osc.stop(now + 0.015);
    } catch {
      osc.disconnect();
      gain.disconnect();
    }
  }

  public stopQueue(): void {
    for (const timer of this.playbackTimers) {
      window.clearTimeout(timer);
    }
    this.playbackTimers = [];

    for (const tone of this.scheduledTones) {
      try {
        tone.osc.stop();
      } catch {
        tone.osc.disconnect();
      }
      try {
        tone.osc.disconnect();
        tone.gain.disconnect();
      } catch {
        continue;
      }
    }
    this.scheduledTones = [];
    this.stopLiveTone();
  }

  public playSequence(
    sequence: string,
    unitMs = 75,
    callbacks?: MorsePlaybackCallbacks
  ): void {
    this.stopQueue();
    const trimmed = sequence.trim();
    if (!trimmed || typeof window === "undefined") {
      callbacks?.onComplete?.();
      return;
    }

    const ctx = this.muted ? null : this.ensureContext();
    let offsetMs = 0;

    const scheduleVisual = (delayMs: number, active: boolean) => {
      const id = window.setTimeout(() => {
        callbacks?.onSignalChange?.(active);
      }, delayMs);
      this.playbackTimers.push(id);
    };

    const scheduleBeep = (delayMs: number, durationMs: number) => {
      if (!ctx || this.muted) {
        return;
      }
      const startSec = ctx.currentTime + delayMs / 1000;
      const endSec = startSec + durationMs / 1000;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(this.frequencyHz, startSec);

      gain.gain.setValueAtTime(0.0001, startSec);
      gain.gain.exponentialRampToValueAtTime(0.2, startSec + 0.006);
      gain.gain.setValueAtTime(0.2, Math.max(startSec + 0.006, endSec - 0.008));
      gain.gain.exponentialRampToValueAtTime(0.0001, endSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startSec);
      osc.stop(endSec + 0.005);
      this.scheduledTones.push({ osc, gain });
    };

    const words = trimmed
      .split("/")
      .map((word) => word.trim().split(/\s+/).filter(Boolean))
      .filter((letters) => letters.length > 0);

    for (let w = 0; w < words.length; w += 1) {
      const letters = words[w];
      if (!letters) {
        continue;
      }
      for (let l = 0; l < letters.length; l += 1) {
        const symbol = letters[l];
        if (!symbol) {
          continue;
        }
        for (let s = 0; s < symbol.length; s += 1) {
          const ch = symbol[s];
          const dur = ch === "-" ? unitMs * 3 : ch === "." ? unitMs : 0;
          if (dur > 0) {
            scheduleBeep(offsetMs, dur);
            scheduleVisual(offsetMs, true);
            scheduleVisual(offsetMs + dur, false);
            offsetMs += dur;
            if (s < symbol.length - 1) {
              offsetMs += unitMs;
            }
          }
        }
        if (l < letters.length - 1) {
          offsetMs += unitMs * 3;
        }
      }
      if (w < words.length - 1) {
        offsetMs += unitMs * 7;
      }
    }

    const endId = window.setTimeout(() => {
      this.scheduledTones = [];
      callbacks?.onSignalChange?.(false);
      callbacks?.onComplete?.();
    }, offsetMs + 20);
    this.playbackTimers.push(endId);
  }

  public dispose(): void {
    this.stopQueue();
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      ctx.close().catch(() => {});
    }
  }
}
