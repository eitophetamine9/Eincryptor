import { describe, expect, it } from "vitest";
import {
  applyCaesarShiftText,
  buildSstvToneSchedule,
  clampFinite,
  computeSpectrogram,
  DEFAULT_ARG_SUBTITLE_VTT,
  encodeMonoWav,
  fftRadix2,
  FRAME_CLUE_PRESETS,
  generateSstvTransmission,
  NUMBERS_STATION_PRESETS,
  parseSubtitleCues,
  SAMPLE_ARG_SUBTITLE_SRT,
  SPECTROGRAM_DEFAULT_MAX_HZ,
  SPECTROGRAM_DEFAULT_MIN_HZ,
  SPECTROGRAM_DEFAULT_SAMPLE_RATE,
  SSTV_HEIGHT,
  SSTV_WIDTH,
  SUBTITLE_MAX_CHARS,
  SUBTITLE_MAX_CUES,
  synthesizeSpectrogramAudio,
} from "@/lib/signal-dsp";

function readAscii(bytes: Uint8Array, start: number, len: number): string {
  let out = "";
  for (let i = 0; i < len; i += 1) {
    out += String.fromCharCode(bytes[start + i] ?? 0);
  }
  return out;
}

function pixelsEqual(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

describe("signal-dsp spectrogram synthesis & STFT", () => {
  it("synthesizes text into PCM audio whose dominant spectral energy lands within 1200-5200 Hz", () => {
    const synth = synthesizeSpectrogramAudio("OBSIDIAN 7", {
      sampleRate: SPECTROGRAM_DEFAULT_SAMPLE_RATE,
      durationSec: 2.0,
      minFreqHz: SPECTROGRAM_DEFAULT_MIN_HZ,
      maxFreqHz: SPECTROGRAM_DEFAULT_MAX_HZ,
    });

    expect(synth.normalizedText).toBe("OBSIDIAN 7");
    expect(synth.sampleRate).toBe(16000);
    expect(synth.samples.length).toBe(32000);

    let peakSample = 0;
    for (let i = 0; i < synth.samples.length; i += 1) {
      const absVal = Math.abs(synth.samples[i] ?? 0);
      if (absVal > peakSample) {
        peakSample = absVal;
      }
    }
    expect(peakSample).toBeGreaterThan(0.5);
    expect(peakSample).toBeLessThanOrEqual(1.0);

    const spec = computeSpectrogram(synth.samples, synth.sampleRate, {
      fftSize: 512,
      maxFrames: 240,
    });

    expect(spec.bins).toBe(256);
    expect(spec.frames).toBeGreaterThan(10);
    expect(spec.maxMagnitude).toBeGreaterThan(0);

    let peakBin = 0;
    let peakMag = 0;
    let inBandEnergy = 0;
    let totalEnergy = 0;

    for (let frame = 0; frame < spec.frames; frame += 1) {
      const offset = frame * spec.bins;
      for (let bin = 0; bin < spec.bins; bin += 1) {
        const mag = spec.magnitudes[offset + bin] ?? 0;
        const freqHz = (bin * spec.sampleRate) / spec.fftSize;
        totalEnergy += mag;
        if (
          freqHz >= SPECTROGRAM_DEFAULT_MIN_HZ &&
          freqHz <= SPECTROGRAM_DEFAULT_MAX_HZ
        ) {
          inBandEnergy += mag;
        }
        if (mag > peakMag) {
          peakMag = mag;
          peakBin = bin;
        }
      }
    }

    const peakFreqHz = (peakBin * spec.sampleRate) / spec.fftSize;
    expect(peakFreqHz).toBeGreaterThanOrEqual(SPECTROGRAM_DEFAULT_MIN_HZ);
    expect(peakFreqHz).toBeLessThanOrEqual(SPECTROGRAM_DEFAULT_MAX_HZ);
    expect(inBandEnergy / totalEnergy).toBeGreaterThan(0.8);
  });

  it("caps input length to 20 characters and handles silent/empty input safely", () => {
    const longSynth = synthesizeSpectrogramAudio(
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ012345"
    );
    expect(longSynth.normalizedText.length).toBe(20);

    const emptySynth = synthesizeSpectrogramAudio("   ");
    expect(emptySynth.normalizedText).toBe("");
    const emptySpec = computeSpectrogram(
      emptySynth.samples,
      emptySynth.sampleRate
    );
    expect(emptySpec.maxMagnitude).toBe(0);
  });

  it("encodes valid 16-bit mono RIFF/WAVE headers and payload length", () => {
    const synth = synthesizeSpectrogramAudio("KEY-1", {
      sampleRate: 16000,
      durationSec: 0.5,
    });
    const wav = encodeMonoWav(synth.samples, synth.sampleRate);
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);

    expect(wav.byteLength).toBe(44 + synth.samples.length * 2);
    expect(readAscii(wav, 0, 4)).toBe("RIFF");
    expect(view.getUint32(4, true)).toBe(36 + synth.samples.length * 2);
    expect(readAscii(wav, 8, 4)).toBe("WAVE");
    expect(readAscii(wav, 12, 4)).toBe("fmt ");
    expect(view.getUint32(16, true)).toBe(16);
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint32(28, true)).toBe(32000);
    expect(view.getUint16(32, true)).toBe(2);
    expect(view.getUint16(34, true)).toBe(16);
    expect(readAscii(wav, 36, 4)).toBe("data");
    expect(view.getUint32(40, true)).toBe(synth.samples.length * 2);
  });
});

describe("signal-dsp SSTV & numbers stations", () => {
  it("generates deterministic 120x80 RGBA SSTV frames with valid pixel bounds", () => {
    const first = generateSstvTransmission("OBSIDIAN RELAY", 0.25, 7);
    const second = generateSstvTransmission("OBSIDIAN RELAY", 0.25, 7);
    const shifted = generateSstvTransmission("OBSIDIAN RELAY", 0.25, 13);

    expect(first.width).toBe(SSTV_WIDTH);
    expect(first.height).toBe(SSTV_HEIGHT);
    expect(first.pixels.length).toBe(SSTV_WIDTH * SSTV_HEIGHT * 4);
    expect(first.metadata.visHex).toBe("0x2C");
    expect(first.metadata.syncHz).toBe(1200);
    expect(first.metadata.shiftedPayload).toBe(
      applyCaesarShiftText("OBSIDIAN RELAY", 7)
    );

    expect(pixelsEqual(first.pixels, second.pixels)).toBe(true);
    expect(first.metadata).toEqual(second.metadata);
    expect(pixelsEqual(first.pixels, shifted.pixels)).toBe(false);

    let allChannelsInRange = true;
    let allAlphaOpaque = true;
    for (let i = 0; i < first.pixels.length; i += 4) {
      const r = first.pixels[i] ?? -1;
      const g = first.pixels[i + 1] ?? -1;
      const b = first.pixels[i + 2] ?? -1;
      const a = first.pixels[i + 3] ?? -1;
      if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) {
        allChannelsInRange = false;
      }
      if (a !== 255) {
        allAlphaOpaque = false;
      }
    }
    expect(allChannelsInRange).toBe(true);
    expect(allAlphaOpaque).toBe(true);

    const schedule = buildSstvToneSchedule(first, 2.0);
    expect(schedule.length).toBeGreaterThan(20);
    for (const seg of schedule) {
      expect(seg.frequencyHz).toBeGreaterThanOrEqual(1100);
      expect(seg.frequencyHz).toBeLessThanOrEqual(2300);
      expect(seg.durationSec).toBeGreaterThan(0);
    }
  });

  it("provides consistent numbers station presets matching their Caesar shifts", () => {
    expect(NUMBERS_STATION_PRESETS.length).toBe(3);
    for (const preset of NUMBERS_STATION_PRESETS) {
      const encoded = applyCaesarShiftText(
        preset.expectedPlaintext,
        preset.expectedShift
      );
      expect(encoded).toBe(preset.cipherText);
    }
  });
});

describe("signal-dsp subtitle clue parser & frame reel", () => {
  it("parses .vtt tracks and flags sub-250ms flash cues", () => {
    const cues = parseSubtitleCues(DEFAULT_ARG_SUBTITLE_VTT);
    expect(cues.length).toBe(3);

    const first = cues[0];
    const flash = cues[1];
    const last = cues[2];

    expect(first?.isFlashCue).toBe(false);
    expect(first?.durationMs).toBe(520);
    expect(first?.hiddenTag).toBeNull();

    expect(flash?.startMs).toBe(540);
    expect(flash?.endMs).toBe(660);
    expect(flash?.durationMs).toBe(120);
    expect(flash?.isFlashCue).toBe(true);
    expect(flash?.hiddenTag).not.toBeNull();

    expect(last?.isFlashCue).toBe(false);
  });

  it("parses .srt tracks with comma timestamps and detects flash and cipher cues", () => {
    const cues = parseSubtitleCues(SAMPLE_ARG_SUBTITLE_SRT);
    expect(cues.length).toBe(3);

    const flashCue = cues[1];
    expect(flashCue?.startMs).toBe(546);
    expect(flashCue?.endMs).toBe(666);
    expect(flashCue?.durationMs).toBe(120);
    expect(flashCue?.isFlashCue).toBe(true);
    expect(flashCue?.hiddenTag).toBe("FLASH + CIPHER HINT");
    expect(flashCue?.text).toContain("VIZPKPHU");

    const customSrt = [
      "1",
      "00:01:02,000 --> 00:01:02,250",
      "Quick blink clue",
      "",
      "2",
      "00:01:03,000 --> 00:01:05,500",
      "Normal transmission line",
    ].join("\n");

    const customCues = parseSubtitleCues(customSrt);
    expect(customCues.length).toBe(2);
    expect(customCues[0]?.startMs).toBe(62000);
    expect(customCues[0]?.endMs).toBe(62250);
    expect(customCues[0]?.isFlashCue).toBe(true);
    expect(customCues[0]?.hiddenTag).toBe("FLASH <=250ms");
    expect(customCues[1]?.isFlashCue).toBe(false);
    expect(customCues[1]?.hiddenTag).toBeNull();
  });

  it("includes a 24-frame ARG clue reel with a single-frame anomaly on Frame 14", () => {
    expect(FRAME_CLUE_PRESETS.length).toBe(24);
    const anomalies = FRAME_CLUE_PRESETS.filter((frame) => frame.isAnomaly);
    expect(anomalies.length).toBe(1);
    expect(anomalies[0]?.frameNumber).toBe(14);
    expect(anomalies[0]?.hiddenGlyph).toBe("KEY:OBSIDIAN-7");
  });
});

describe("signal-dsp adversarial & boundary hardening", () => {
  it("handles non-power-of-2 FFT sizes safely without throwing or producing NaN", () => {
    const real = new Float32Array([1, 2, 3, 4, 5, 6]);
    const imag = new Float32Array([0, 0, 0, 0, 0, 0]);
    fftRadix2(real, imag);
    expect(Array.from(real)).toEqual([1, 2, 3, 4, 5, 6]);

    const mismatchImag = new Float32Array(4);
    fftRadix2(real, mismatchImag);
    expect(Array.from(real)).toEqual([1, 2, 3, 4, 5, 6]);

    const signal = new Float32Array(1200);
    for (let i = 0; i < signal.length; i += 1) {
      signal[i] = Math.sin((2 * Math.PI * 2000 * i) / 16000);
    }

    const spec300 = computeSpectrogram(signal, 16000, { fftSize: 300 });
    expect(spec300.fftSize).toBe(512);
    expect(spec300.bins).toBe(256);
    expect(Number.isFinite(spec300.maxMagnitude)).toBe(true);
    expect(spec300.maxMagnitude).toBeGreaterThan(0);

    const spec1000 = computeSpectrogram(signal, 16000, { fftSize: 1000 });
    expect(spec1000.fftSize).toBe(1024);
    expect(spec1000.bins).toBe(512);
  });

  it("sanitizes NaN and Infinity across all exported DSP helpers", () => {
    expect(clampFinite(Number.NaN, 0, 10, 5)).toBe(5);
    expect(clampFinite(Number.POSITIVE_INFINITY, 0, 10, 5)).toBe(5);
    expect(clampFinite(Number.NEGATIVE_INFINITY, 0, 10, 5)).toBe(5);
    expect(clampFinite(-4, 0, 10, 5)).toBe(0);
    expect(clampFinite(40, 0, 10, 5)).toBe(10);

    const synth = synthesizeSpectrogramAudio("TEST", {
      sampleRate: Number.NaN,
      durationSec: Number.POSITIVE_INFINITY,
      minFreqHz: Number.NEGATIVE_INFINITY,
      maxFreqHz: Number.NaN,
    });
    expect(synth.sampleRate).toBe(SPECTROGRAM_DEFAULT_SAMPLE_RATE);
    expect(synth.samples.length).toBeGreaterThan(0);
    for (let i = 0; i < synth.samples.length; i += 1) {
      expect(Number.isFinite(synth.samples[i])).toBe(true);
    }

    const dirtySamples = new Float32Array([
      0.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      -0.5,
    ]);
    const wav = encodeMonoWav(dirtySamples, Number.NaN);
    const wavView = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    expect(wavView.getUint32(24, true)).toBe(SPECTROGRAM_DEFAULT_SAMPLE_RATE);
    expect(wavView.getInt16(46, true)).toBe(0);
    expect(wavView.getInt16(48, true)).toBe(0);
    expect(wavView.getInt16(50, true)).toBe(0);

    const dirtySpec = computeSpectrogram(dirtySamples, Number.NaN, {
      fftSize: Number.NaN,
      maxFrames: Number.POSITIVE_INFINITY,
    });
    expect(dirtySpec.sampleRate).toBe(SPECTROGRAM_DEFAULT_SAMPLE_RATE);
    expect(dirtySpec.fftSize).toBe(512);
    expect(Number.isFinite(dirtySpec.maxMagnitude)).toBe(true);

    expect(applyCaesarShiftText("ABC", Number.NaN)).toBe("ABC");
    expect(applyCaesarShiftText("ABC", Number.POSITIVE_INFINITY)).toBe("ABC");

    const sstv = generateSstvTransmission(
      "SIGNAL",
      Number.NaN,
      Number.POSITIVE_INFINITY
    );
    expect(sstv.metadata.caesarShift).toBe(0);
    expect(sstv.pixels.length).toBe(SSTV_WIDTH * SSTV_HEIGHT * 4);

    const schedule = buildSstvToneSchedule(sstv, Number.NaN);
    expect(schedule.length).toBeGreaterThan(0);
    for (const seg of schedule) {
      expect(Number.isFinite(seg.startSec)).toBe(true);
      expect(Number.isFinite(seg.durationSec)).toBe(true);
      expect(Number.isFinite(seg.frequencyHz)).toBe(true);
    }
  });

  it("caps oversized subtitle tracks by cue count and character length", () => {
    const manyBlocks: string[] = ["WEBVTT"];
    for (let i = 0; i < SUBTITLE_MAX_CUES + 120; i += 1) {
      const startSec = String(i).padStart(2, "0");
      manyBlocks.push(
        `00:00:${startSec}.000 --> 00:00:${startSec}.400\nCue payload ${i}`
      );
    }
    const cappedByCues = parseSubtitleCues(manyBlocks.join("\n\n"));
    expect(cappedByCues.length).toBe(SUBTITLE_MAX_CUES);

    const padding = "A".repeat(SUBTITLE_MAX_CHARS + 5000);
    const oversizedTrack = [
      "WEBVTT",
      "",
      "00:00:00.000 --> 00:00:00.120",
      "Early flash cue",
      "",
      "00:00:01.000 --> 00:00:02.000",
      padding,
      "",
      "00:00:03.000 --> 00:00:03.100",
      "Tail cue beyond byte limit",
    ].join("\n");

    const cappedByChars = parseSubtitleCues(oversizedTrack);
    expect(cappedByChars.length).toBe(2);
    expect(cappedByChars[0]?.isFlashCue).toBe(true);
    expect(cappedByChars[1]?.text.length).toBeLessThanOrEqual(
      SUBTITLE_MAX_CHARS
    );
  });
});
