"use client";

import { useReducedMotion } from "framer-motion";
import {
  AudioWaveform,
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  Film,
  Grid3X3,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Square,
  Subtitles,
  Upload,
  Volume2,
  VolumeX,
  Waves,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { ObsidianCard } from "@/components/layout/ObsidianCard";
import { MorseTapperView } from "@/components/views/MorseTapperView";
import type { WasmEngineState } from "@/hooks/useWasmEngine";
import {
  buildSstvToneSchedule,
  clampFinite,
  computeSpectrogram,
  DEFAULT_ARG_SUBTITLE_VTT,
  encodeMonoWav,
  FRAME_CLUE_PRESETS,
  generateSstvTransmission,
  normalizeSpectrogramText,
  NUMBERS_STATION_PRESETS,
  parseSubtitleCues,
  playDtmfTone,
  playSstvPreview,
  SAMPLE_ARG_SUBTITLE_SRT,
  SPECTROGRAM_DEFAULT_MAX_HZ,
  SPECTROGRAM_DEFAULT_MIN_HZ,
  SPECTROGRAM_DEFAULT_SAMPLE_RATE,
  SPECTROGRAM_MAX_CHARS,
  SSTV_HEIGHT,
  SSTV_WIDTH,
  SUBTITLE_MAX_CHARS,
  synthesizeSpectrogramAudio,
  type FrameClueEntry,
  type SpectrogramData,
} from "@/lib/signal-dsp";

export type SignalLabMode = "morse" | "spectrogram" | "sstv" | "dtmf";

interface SignalLabViewProps {
  readonly engineState: WasmEngineState;
  readonly guidedMode?: SignalLabMode;
}

type SpectrogramPalette = "obsidian" | "emerald";

interface LoadedAudioSource {
  readonly label: string;
  readonly samples: Float32Array;
  readonly sampleRate: number;
  readonly durationSec: number;
  readonly isUploaded: boolean;
}

interface SpectrogramProbe {
  readonly freqHz: number;
  readonly timeSec: number;
}

const MAX_WAV_UPLOAD_BYTES = 8 * 1024 * 1024;
const MAX_COMPRESSED_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_DTMF_PAIRS_CHARS = 2048;
const MAX_DTMF_REPLAY_SYMBOLS = 64;

const FOCUS_RING_CLASS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

const MODE_TABS: readonly {
  readonly id: SignalLabMode;
  readonly label: string;
  readonly sublabel: string;
}[] = [
  { id: "morse", label: "Morse CW", sublabel: "Tapper & Audio" },
  {
    id: "spectrogram",
    label: "Spectrogram & Frames",
    sublabel: "FFT + Clue Reel",
  },
  { id: "sstv", label: "SSTV & Radio", sublabel: "Scanline + Stations" },
  { id: "dtmf", label: "DTMF Keyer", sublabel: "ITU-T Dual-Tone" },
];

const DTMF_ROWS: readonly (readonly string[])[] = [
  ["1", "2", "3", "A"],
  ["4", "5", "6", "B"],
  ["7", "8", "9", "C"],
  ["*", "0", "#", "D"],
];

const DTMF_LOW_BANDS: readonly number[] = [697, 770, 852, 941];
const DTMF_HIGH_BANDS: readonly number[] = [1209, 1336, 1477, 1633];

const FALLBACK_FRAME: FrameClueEntry = {
  frameNumber: 1,
  timecode: "00:00:00.000",
  signalDb: -48,
  carrierLabel: "SYNC FRAME 01",
  seed: 4197,
  isAnomaly: false,
  hiddenGlyph: null,
  caption: "Standard carrier sweep.",
};

function getDtmfKeyAriaLabel(symbol: string, lowHz: number, highHz: number): string {
  if (symbol === "*") {
    return `DTMF Star key (*), ${lowHz} plus ${highHz} Hz`;
  }
  if (symbol === "#") {
    return `DTMF Hash key (#), ${lowHz} plus ${highHz} Hz`;
  }
  return `DTMF key ${symbol}, ${lowHz} plus ${highHz} Hz`;
}

function isWavFile(file: File): boolean {
  const lowerName = file.name.toLowerCase();
  const lowerType = file.type.toLowerCase();
  return (
    lowerName.endsWith(".wav") ||
    lowerType === "audio/wav" ||
    lowerType === "audio/x-wav" ||
    lowerType === "audio/wave"
  );
}

function formatMs(ms: number): string {
  const safe = Math.max(0, Math.round(clampFinite(ms, 0, 86400000, 0)));
  const seconds = Math.floor(safe / 1000);
  const millis = safe % 1000;
  return `${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}s`;
}

function drawFrameClueCanvas(
  canvas: HTMLCanvasElement,
  entry: FrameClueEntry
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = entry.isAnomaly ? "#04160b" : "#060607";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = entry.isAnomaly
    ? "rgba(74, 222, 128, 0.22)"
    : "rgba(255, 255, 255, 0.06)";
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
    ctx.fillRect(0, y, w, 1);
  }

  ctx.beginPath();
  ctx.strokeStyle = entry.isAnomaly ? "#4ade80" : "rgba(244, 244, 245, 0.55)";
  ctx.lineWidth = entry.isAnomaly ? 2 : 1.25;
  const midY = h * 0.54;
  for (let x = 0; x < w; x += 2) {
    const phase = x * 0.045 + entry.frameNumber * 0.65;
    const amp = entry.isAnomaly ? 36 : 16;
    const harmonic =
      Math.sin(phase) * amp + Math.cos(phase * 2.7 + entry.seed) * (amp * 0.35);
    const y = midY + harmonic;
    if (x === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();

  if (entry.isAnomaly && entry.hiddenGlyph) {
    ctx.fillStyle = "rgba(74, 222, 128, 0.14)";
    ctx.fillRect(22, 42, w - 44, h - 84);
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(22, 42, w - 44, h - 84);

    ctx.fillStyle = "#4ade80";
    ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.fillText("SINGLE-FRAME INJECTION — FRAME 14", w / 2, 72);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 26px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(entry.hiddenGlyph, w / 2, h / 2 + 6);

    ctx.fillStyle = "#4ade80";
    ctx.font = "500 12px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("CAESAR SHIFT +7  ·  VERIFY IN SSTV & RADIO", w / 2, h - 58);
    ctx.textAlign = "start";
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.font = "500 12px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(`CARRIER LOCK  ·  ${entry.carrierLabel}`, 18, 30);

    ctx.fillStyle = "rgba(161, 161, 170, 0.85)";
    ctx.font = "400 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(`SNR ${entry.signalDb} dB  ·  24 FPS ARG REEL`, 18, h - 18);
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = "right";
  ctx.fillText(
    `F${String(entry.frameNumber).padStart(2, "0")}/24  ${entry.timecode}`,
    w - 16,
    24
  );
  ctx.textAlign = "start";
}

function drawSpectrogramCanvas(
  canvas: HTMLCanvasElement,
  data: SpectrogramData,
  contrast: number,
  gain: number,
  palette: SpectrogramPalette
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  const width = canvas.width;
  const height = canvas.height;
  const safeContrast = clampFinite(contrast, 0.6, 2.6, 1.35);
  const safeGain = clampFinite(gain, 0.5, 3, 1.45);

  ctx.fillStyle = "#050506";
  ctx.fillRect(0, 0, width, height);

  if (
    data.frames === 0 ||
    data.bins === 0 ||
    !Number.isFinite(data.maxMagnitude) ||
    data.maxMagnitude <= 0
  ) {
    ctx.fillStyle = "#71717a";
    ctx.font = "500 12px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.fillText(
      "NO SPECTRAL ENERGY — ENTER PHRASE OR UPLOAD AUDIO",
      width / 2,
      height / 2
    );
    ctx.textAlign = "start";
    return;
  }

  const img = ctx.createImageData(width, height);
  const out = img.data;
  const invMax = 1 / data.maxMagnitude;
  const nyquist = data.sampleRate / 2;
  const visibleMaxHz = Math.min(
    nyquist,
    Math.max(6000, SPECTROGRAM_DEFAULT_MAX_HZ + 800)
  );
  const maxBin = Math.min(
    data.bins - 1,
    Math.max(1, Math.round((visibleMaxHz / nyquist) * (data.bins - 1)))
  );

  for (let px = 0; px < width; px += 1) {
    const frameFloat = (px / Math.max(1, width - 1)) * (data.frames - 1);
    const frameIdx = Math.min(data.frames - 1, Math.floor(frameFloat));
    const frameOffset = frameIdx * data.bins;

    for (let py = 0; py < height; py += 1) {
      const freqRatio = 1 - py / Math.max(1, height - 1);
      const binIdx = Math.min(maxBin, Math.floor(freqRatio * maxBin));
      const mag = data.magnitudes[frameOffset + binIdx] ?? 0;
      const linear = clampFinite(mag * invMax * safeGain, 0, 1, 0);
      const logScaled = Math.log1p(linear * 18) / Math.log1p(18);
      const shaped = Math.pow(
        clampFinite(logScaled, 0, 1, 0),
        safeContrast
      );

      const offset = (py * width + px) * 4;
      if (palette === "emerald") {
        const r = Math.round(
          shaped > 0.72 ? (shaped - 0.72) * 520 : shaped * 26
        );
        const g = Math.round(Math.min(255, shaped * 250 + 5));
        const b = Math.round(
          Math.min(255, shaped * 140 + (shaped > 0.8 ? 60 : 6))
        );
        out[offset] = Math.min(255, r);
        out[offset + 1] = g;
        out[offset + 2] = b;
        out[offset + 3] = 255;
      } else {
        const v = Math.round(6 + shaped * 246);
        out[offset] = v;
        out[offset + 1] = v;
        out[offset + 2] = Math.min(255, Math.round(v * 1.02));
        out[offset + 3] = 255;
      }
    }
  }

  ctx.putImageData(img, 0, 0);

  const guideFreqs = [
    SPECTROGRAM_DEFAULT_MIN_HZ,
    3200,
    SPECTROGRAM_DEFAULT_MAX_HZ,
  ];
  ctx.strokeStyle =
    palette === "emerald"
      ? "rgba(74, 222, 128, 0.25)"
      : "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = 1;
  ctx.font = "500 10px ui-monospace, SFMono-Regular, Menlo, monospace";

  for (const hz of guideFreqs) {
    if (hz > visibleMaxHz) {
      continue;
    }
    const y = Math.round((1 - hz / visibleMaxHz) * (height - 1));
    ctx.beginPath();
    ctx.setLineDash([3, 4]);
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
    ctx.fillRect(6, Math.max(2, y - 12), 54, 13);
    ctx.fillStyle = palette === "emerald" ? "#4ade80" : "#e4e4e7";
    ctx.fillText(`${(hz / 1000).toFixed(1)} kHz`, 10, Math.max(12, y - 2));
  }
}

export function SignalLabView({ engineState, guidedMode }: SignalLabViewProps) {
  const prefersReduced = useReducedMotion() ?? false;
  const [activeMode, setActiveMode] = useState<SignalLabMode>(
    guidedMode ?? "morse"
  );

  useEffect(() => {
    if (guidedMode) {
      setActiveMode(guidedMode);
    }
  }, [guidedMode]);

  const tabRefs = useRef<Partial<Record<SignalLabMode, HTMLButtonElement | null>>>(
    {}
  );
  const isMountedRef = useRef<boolean>(true);
  const uploadNonceRef = useRef<number>(0);
  const activeDecodeCtxRef = useRef<AudioContext | null>(null);
  const downloadRevokeMapRef = useRef<Map<number, string>>(new Map());

  const [phraseInput, setPhraseInput] = useState<string>("OBSIDIAN 7");
  const [audioSource, setAudioSource] = useState<LoadedAudioSource>(() => {
    const initial = synthesizeSpectrogramAudio("OBSIDIAN 7");
    return {
      label: `SYNTH: ${initial.normalizedText}`,
      samples: initial.samples,
      sampleRate: initial.sampleRate,
      durationSec: initial.durationSec,
      isUploaded: false,
    };
  });
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [contrast, setContrast] = useState<number>(1.35);
  const [gain, setGain] = useState<number>(1.45);
  const [palette, setPalette] = useState<SpectrogramPalette>("obsidian");
  const [isPlayingSpec, setIsPlayingSpec] = useState<boolean>(false);
  const [probe, setProbe] = useState<SpectrogramProbe | null>(null);

  const specCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const specAudioCtxRef = useRef<AudioContext | null>(null);
  const specBufferSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [frameIndex, setFrameIndex] = useState<number>(0);
  const [isPlayingFrames, setIsPlayingFrames] = useState<boolean>(false);
  const [subtitleText, setSubtitleText] = useState<string>(
    DEFAULT_ARG_SUBTITLE_VTT
  );
  const frameCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [selectedStationId, setSelectedStationId] = useState<string>(
    NUMBERS_STATION_PRESETS[0]?.id ?? "uvb-76"
  );
  const [stationShift, setStationShift] = useState<number>(
    NUMBERS_STATION_PRESETS[0]?.expectedShift ?? 7
  );
  const [sstvPayload, setSstvPayload] = useState<string>("OBSIDIAN VAULT NORTH");
  const [sstvShift, setSstvShift] = useState<number>(7);
  const [sstvNoise, setSstvNoise] = useState<number>(0.18);
  const [sstvScanNonce, setSstvScanNonce] = useState<number>(0);
  const [sstvProgress, setSstvProgress] = useState<number>(100);
  const [isPlayingSstv, setIsPlayingSstv] = useState<boolean>(false);

  const sstvCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sstvStopAudioRef = useRef<(() => void) | null>(null);

  const [dtmfMuted, setDtmfMuted] = useState<boolean>(false);
  const dtmfMutedRef = useRef<boolean>(false);
  const [activeDtmfKey, setActiveDtmfKey] = useState<string | null>(null);
  const [lastDtmfTelemetry, setLastDtmfTelemetry] = useState<string>("READY");
  const [dtmfPairsInput, setDtmfPairsInput] = useState<string>(
    "697:1209, 770+1336, 852:1477, 941:1336"
  );
  const [isReplayingDtmf, setIsReplayingDtmf] = useState<boolean>(false);

  const dtmfCtxRef = useRef<AudioContext | null>(null);
  const dtmfTimersRef = useRef<Set<number>>(new Set());
  const dtmfCancelsRef = useRef<Set<() => void>>(new Set());

  const abortActiveAudioDecode = useCallback(() => {
    uploadNonceRef.current += 1;
    if (activeDecodeCtxRef.current) {
      const closing = activeDecodeCtxRef.current;
      activeDecodeCtxRef.current = null;
      closing.close().catch(() => {});
    }
  }, []);

  const stopSpectrogramAudio = useCallback(() => {
    if (specBufferSourceRef.current) {
      try {
        specBufferSourceRef.current.stop();
      } catch {}
      try {
        specBufferSourceRef.current.disconnect();
      } catch {}
      specBufferSourceRef.current = null;
    }
    setIsPlayingSpec(false);
  }, []);

  const stopSstvAudio = useCallback(() => {
    if (sstvStopAudioRef.current) {
      sstvStopAudioRef.current();
      sstvStopAudioRef.current = null;
    }
    setIsPlayingSstv(false);
  }, []);

  const stopActiveDtmfTonesOnly = useCallback(() => {
    const activeCancels = Array.from(dtmfCancelsRef.current);
    dtmfCancelsRef.current.clear();
    for (const cancel of activeCancels) {
      cancel();
    }
  }, []);

  const stopDtmfPlayback = useCallback(() => {
    for (const timer of dtmfTimersRef.current) {
      window.clearTimeout(timer);
    }
    dtmfTimersRef.current.clear();
    stopActiveDtmfTonesOnly();
    setIsReplayingDtmf(false);
    setActiveDtmfKey(null);
  }, [stopActiveDtmfTonesOnly]);

  useEffect(() => {
    dtmfMutedRef.current = dtmfMuted;
    if (dtmfMuted) {
      stopActiveDtmfTonesOnly();
    }
  }, [dtmfMuted, stopActiveDtmfTonesOnly]);

  useEffect(() => {
    abortActiveAudioDecode();
    stopSpectrogramAudio();
    stopSstvAudio();
    stopDtmfPlayback();
    setIsPlayingFrames(false);
  }, [
    abortActiveAudioDecode,
    activeMode,
    stopDtmfPlayback,
    stopSpectrogramAudio,
    stopSstvAudio,
  ]);

  useEffect(() => {
    isMountedRef.current = true;
    const revokeMap = downloadRevokeMapRef.current;
    return () => {
      isMountedRef.current = false;
      abortActiveAudioDecode();
      stopSpectrogramAudio();
      stopSstvAudio();
      stopDtmfPlayback();
      if (specAudioCtxRef.current) {
        specAudioCtxRef.current.close().catch(() => {});
        specAudioCtxRef.current = null;
      }
      if (dtmfCtxRef.current) {
        dtmfCtxRef.current.close().catch(() => {});
        dtmfCtxRef.current = null;
      }
      for (const [timerId, objectUrl] of revokeMap.entries()) {
        window.clearTimeout(timerId);
        URL.revokeObjectURL(objectUrl);
      }
      revokeMap.clear();
    };
  }, [
    abortActiveAudioDecode,
    stopDtmfPlayback,
    stopSpectrogramAudio,
    stopSstvAudio,
  ]);

  const handleTabKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      const count = MODE_TABS.length;
      let nextIndex = -1;
      if (event.key === "ArrowRight") {
        nextIndex = (currentIndex + 1) % count;
      } else if (event.key === "ArrowLeft") {
        nextIndex = (currentIndex - 1 + count) % count;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = count - 1;
      }
      if (nextIndex === -1) {
        return;
      }
      event.preventDefault();
      const targetTab = MODE_TABS[nextIndex];
      if (!targetTab) {
        return;
      }
      setActiveMode(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    },
    []
  );

  const spectrogramData = useMemo(
    () =>
      computeSpectrogram(audioSource.samples, audioSource.sampleRate, {
        fftSize: 512,
        maxFrames: 300,
      }),
    [audioSource]
  );

  useEffect(() => {
    if (activeMode !== "spectrogram" || !specCanvasRef.current) {
      return;
    }
    drawSpectrogramCanvas(
      specCanvasRef.current,
      spectrogramData,
      contrast,
      gain,
      palette
    );
  }, [activeMode, contrast, gain, palette, spectrogramData]);

  const handleSynthesizePhrase = useCallback(() => {
    abortActiveAudioDecode();
    stopSpectrogramAudio();
    setUploadError(null);
    const result = synthesizeSpectrogramAudio(phraseInput, {
      sampleRate: SPECTROGRAM_DEFAULT_SAMPLE_RATE,
      minFreqHz: SPECTROGRAM_DEFAULT_MIN_HZ,
      maxFreqHz: SPECTROGRAM_DEFAULT_MAX_HZ,
    });
    setAudioSource({
      label: result.normalizedText
        ? `SYNTH: ${result.normalizedText}`
        : "SYNTH: SILENCE",
      samples: result.samples,
      sampleRate: result.sampleRate,
      durationSec: result.durationSec,
      isUploaded: false,
    });
  }, [abortActiveAudioDecode, phraseInput, stopSpectrogramAudio]);

  const handleTogglePlaySpectrogram = useCallback(() => {
    if (isPlayingSpec) {
      stopSpectrogramAudio();
      return;
    }
    if (audioSource.samples.length === 0 || typeof window === "undefined") {
      return;
    }
    const AudioCtor = window.AudioContext;
    if (!AudioCtor) {
      return;
    }

    let ctx = specAudioCtxRef.current;
    if (!ctx || ctx.state === "closed") {
      try {
        ctx = new AudioCtor();
        specAudioCtxRef.current = ctx;
      } catch {
        return;
      }
    }

    try {
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      const buffer = ctx.createBuffer(
        1,
        audioSource.samples.length,
        audioSource.sampleRate
      );
      buffer.getChannelData(0).set(audioSource.samples);

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.onended = () => {
        if (specBufferSourceRef.current === src) {
          specBufferSourceRef.current = null;
          setIsPlayingSpec(false);
        }
      };
      specBufferSourceRef.current = src;
      setIsPlayingSpec(true);
      src.start();
    } catch {
      stopSpectrogramAudio();
      if (specAudioCtxRef.current === ctx) {
        specAudioCtxRef.current = null;
        ctx.close().catch(() => {});
      }
    }
  }, [audioSource, isPlayingSpec, stopSpectrogramAudio]);

  const handleDownloadWav = useCallback(() => {
    if (audioSource.samples.length === 0 || typeof window === "undefined") {
      return;
    }
    const wavBytes = encodeMonoWav(audioSource.samples, audioSource.sampleRate);
    const copy = new Uint8Array(wavBytes.byteLength);
    copy.set(wavBytes);
    const blob = new Blob([copy.buffer], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const slug =
      normalizeSpectrogramText(phraseInput)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-") || "signal";
    anchor.href = url;
    anchor.download = `eincryptor-${slug}.wav`;

    try {
      document.body.appendChild(anchor);
      anchor.click();
    } finally {
      if (anchor.parentNode) {
        anchor.parentNode.removeChild(anchor);
      }
      const timerId = window.setTimeout(() => {
        downloadRevokeMapRef.current.delete(timerId);
        URL.revokeObjectURL(url);
      }, 1500);
      downloadRevokeMapRef.current.set(timerId, url);
    }
  }, [audioSource, phraseInput]);

  const handleAudioUpload = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) {
        return;
      }
      abortActiveAudioDecode();
      stopSpectrogramAudio();
      setUploadError(null);

      if (file.size === 0) {
        setUploadError("Audio file is empty (0 bytes).");
        return;
      }

      const wav = isWavFile(file);
      const maxBytes = wav ? MAX_WAV_UPLOAD_BYTES : MAX_COMPRESSED_UPLOAD_BYTES;
      if (file.size > maxBytes) {
        const limitMb = wav ? 8 : 5;
        setUploadError(
          `Audio file exceeds ${limitMb} MB limit for ${wav ? ".wav" : "compressed"} uploads.`
        );
        return;
      }

      const AudioCtor = window.AudioContext;
      if (!AudioCtor) {
        setUploadError("Web Audio API is unavailable in this browser.");
        return;
      }

      const nonce = uploadNonceRef.current;
      let tempCtx: AudioContext | null = null;
      try {
        const arrayBuffer = await file.arrayBuffer();
        if (!isMountedRef.current || uploadNonceRef.current !== nonce) {
          return;
        }
        tempCtx = new AudioCtor();
        activeDecodeCtxRef.current = tempCtx;
        const decoded = await tempCtx.decodeAudioData(arrayBuffer);
        if (!isMountedRef.current || uploadNonceRef.current !== nonce) {
          return;
        }
        const channelCount = Math.max(1, decoded.numberOfChannels);
        const maxSamples = Math.min(decoded.length, decoded.sampleRate * 30);
        const mono = new Float32Array(maxSamples);
        for (let ch = 0; ch < channelCount; ch += 1) {
          const channelData = decoded.getChannelData(ch);
          const scale = 1 / channelCount;
          for (let i = 0; i < maxSamples; i += 1) {
            mono[i] = (mono[i] ?? 0) + (channelData[i] ?? 0) * scale;
          }
        }
        setAudioSource({
          label: `FILE: ${file.name}`,
          samples: mono,
          sampleRate: decoded.sampleRate,
          durationSec: maxSamples / decoded.sampleRate,
          isUploaded: true,
        });
      } catch {
        if (isMountedRef.current && uploadNonceRef.current === nonce) {
          setUploadError(
            "Could not decode audio file. Try a standard .wav, .mp3, or .ogg file."
          );
        }
      } finally {
        if (tempCtx) {
          if (activeDecodeCtxRef.current === tempCtx) {
            activeDecodeCtxRef.current = null;
          }
          tempCtx.close().catch(() => {});
        }
      }
    },
    [abortActiveAudioDecode, stopSpectrogramAudio]
  );

  const handleSpecPointerMove = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return;
      }
      const xRatio = clampFinite(
        (event.clientX - rect.left) / rect.width,
        0,
        1,
        0
      );
      const yRatio = clampFinite(
        (event.clientY - rect.top) / rect.height,
        0,
        1,
        0
      );
      const nyquist = audioSource.sampleRate / 2;
      const visibleMaxHz = Math.min(
        nyquist,
        Math.max(6000, SPECTROGRAM_DEFAULT_MAX_HZ + 800)
      );
      setProbe({
        freqHz: Math.round((1 - yRatio) * visibleMaxHz),
        timeSec: Number((xRatio * audioSource.durationSec).toFixed(2)),
      });
    },
    [audioSource.durationSec, audioSource.sampleRate]
  );

  const currentFrame = useMemo<FrameClueEntry>(
    () =>
      FRAME_CLUE_PRESETS[frameIndex] ??
      FRAME_CLUE_PRESETS[0] ??
      FALLBACK_FRAME,
    [frameIndex]
  );

  useEffect(() => {
    if (activeMode !== "spectrogram" || !frameCanvasRef.current) {
      return;
    }
    drawFrameClueCanvas(frameCanvasRef.current, currentFrame);
  }, [activeMode, currentFrame]);

  useEffect(() => {
    if (!isPlayingFrames || activeMode !== "spectrogram") {
      return;
    }
    const lastIndex = FRAME_CLUE_PRESETS.length - 1;
    const intervalMs = prefersReduced ? 1000 : 120;
    const id = window.setInterval(() => {
      setFrameIndex((prev) => {
        if (prefersReduced && prev >= lastIndex) {
          setIsPlayingFrames(false);
          return lastIndex;
        }
        return (prev + 1) % FRAME_CLUE_PRESETS.length;
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [activeMode, isPlayingFrames, prefersReduced]);

  const parsedSubtitles = useMemo(
    () => parseSubtitleCues(subtitleText),
    [subtitleText]
  );

  const sstvTransmission = useMemo(
    () => generateSstvTransmission(sstvPayload, sstvNoise, sstvShift),
    [sstvNoise, sstvPayload, sstvShift]
  );

  useEffect(() => {
    if (activeMode !== "sstv" || !sstvCanvasRef.current) {
      return;
    }
    const canvas = sstvCanvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const offscreen = document.createElement("canvas");
    offscreen.width = sstvTransmission.width;
    offscreen.height = sstvTransmission.height;
    const offCtx = offscreen.getContext("2d");
    if (!offCtx) {
      return;
    }
    const imageData = offCtx.createImageData(
      sstvTransmission.width,
      sstvTransmission.height
    );
    imageData.data.set(sstvTransmission.pixels);
    offCtx.putImageData(imageData, 0, 0);

    ctx.imageSmoothingEnabled = false;

    if (prefersReduced) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(offscreen, 0, 0, canvas.width, canvas.height);
      setSstvProgress(100);
      return;
    }

    let rafId = 0;
    let currentLine = 0;
    const totalLines = sstvTransmission.height;
    const scaleY = canvas.height / totalLines;

    ctx.fillStyle = "#050506";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const step = () => {
      const nextLine = Math.min(totalLines, currentLine + 2);
      ctx.drawImage(
        offscreen,
        0,
        currentLine,
        sstvTransmission.width,
        nextLine - currentLine,
        0,
        Math.floor(currentLine * scaleY),
        canvas.width,
        Math.ceil((nextLine - currentLine) * scaleY)
      );

      currentLine = nextLine;
      setSstvProgress(Math.round((currentLine / totalLines) * 100));

      if (currentLine < totalLines) {
        const beamY = Math.floor(currentLine * scaleY);
        ctx.fillStyle = "rgba(74, 222, 128, 0.85)";
        ctx.fillRect(0, beamY, canvas.width, 2);
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [activeMode, prefersReduced, sstvScanNonce, sstvTransmission]);

  const handleToggleSstvAudio = useCallback(() => {
    if (isPlayingSstv) {
      stopSstvAudio();
      return;
    }
    const schedule = buildSstvToneSchedule(sstvTransmission, 2.2);
    setIsPlayingSstv(true);
    sstvStopAudioRef.current = playSstvPreview(schedule, sstvNoise, () => {
      sstvStopAudioRef.current = null;
      setIsPlayingSstv(false);
    });
  }, [isPlayingSstv, sstvNoise, sstvTransmission, stopSstvAudio]);

  const activeStation = useMemo(() => {
    return (
      NUMBERS_STATION_PRESETS.find((preset) => preset.id === selectedStationId) ??
      NUMBERS_STATION_PRESETS[0]
    );
  }, [selectedStationId]);

  const stationDecodedResult = useMemo(() => {
    if (!activeStation || engineState.status !== "ready") {
      return { ok: true as const, value: "" };
    }
    const res = engineState.engine.caesarDecode(
      activeStation.cipherText,
      stationShift
    );
    if (res.ok) {
      return { ok: true as const, value: res.value };
    }
    return { ok: false as const, error: res.error };
  }, [activeStation, engineState, stationShift]);

  const stationMatched =
    activeStation !== undefined &&
    stationDecodedResult.ok &&
    stationDecodedResult.value.trim().toUpperCase() ===
      activeStation.expectedPlaintext.toUpperCase();

  const ensureDtmfContext = useCallback((): AudioContext | null => {
    if (typeof window === "undefined") {
      return null;
    }
    if (!dtmfCtxRef.current || dtmfCtxRef.current.state === "closed") {
      const AudioCtor = window.AudioContext;
      if (!AudioCtor) {
        return null;
      }
      try {
        dtmfCtxRef.current = new AudioCtor();
      } catch {
        return null;
      }
    }
    if (dtmfCtxRef.current.state === "suspended") {
      dtmfCtxRef.current.resume().catch(() => {});
    }
    return dtmfCtxRef.current;
  }, []);

  const scheduleTrackedDtmfTone = useCallback(
    (lowHz: number, highHz: number, durationMs: number) => {
      if (dtmfMutedRef.current) {
        return;
      }
      const ctx = ensureDtmfContext();
      let cancelRef: (() => void) | null = null;
      const cancel = playDtmfTone(lowHz, highHz, durationMs, ctx, () => {
        if (cancelRef) {
          dtmfCancelsRef.current.delete(cancelRef);
        }
      });
      cancelRef = cancel;
      dtmfCancelsRef.current.add(cancel);
    },
    [ensureDtmfContext]
  );

  const scheduleTrackedTimer = useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      dtmfTimersRef.current.delete(id);
      fn();
    }, delayMs);
    dtmfTimersRef.current.add(id);
  }, []);

  const handlePressDtmfKey = useCallback(
    (symbol: string, rowIdx: number, colIdx: number) => {
      let lowHz = DTMF_LOW_BANDS[rowIdx] ?? 697;
      let highHz = DTMF_HIGH_BANDS[colIdx] ?? 1209;

      if (engineState.status === "ready") {
        const lookup = engineState.engine.dtmfFrequencies(symbol);
        if (lookup.ok) {
          lowHz = lookup.value.low_hz;
          highHz = lookup.value.high_hz;
        }
      }

      setActiveDtmfKey(symbol);
      setLastDtmfTelemetry(`KEY ${symbol}  ·  ${lowHz} Hz + ${highHz} Hz`);

      const pairToken = `${lowHz}:${highHz}`;
      setDtmfPairsInput((prev) => {
        const trimmed = prev.trim();
        const next = trimmed.length > 0 ? `${trimmed}, ${pairToken}` : pairToken;
        return next.length <= MAX_DTMF_PAIRS_CHARS ? next : prev;
      });

      scheduleTrackedDtmfTone(lowHz, highHz, 175);

      scheduleTrackedTimer(() => {
        setActiveDtmfKey((current) => (current === symbol ? null : current));
      }, 190);
    },
    [engineState, scheduleTrackedDtmfTone, scheduleTrackedTimer]
  );

  const dtmfDecodedResult = useMemo(() => {
    const trimmed = dtmfPairsInput.trim();
    if (!trimmed) {
      return { ok: true as const, value: "" };
    }
    if (engineState.status !== "ready") {
      return { ok: true as const, value: "" };
    }
    const res = engineState.engine.dtmfDecodePairs(trimmed);
    if (res.ok) {
      return { ok: true as const, value: res.value };
    }
    return { ok: false as const, error: res.error };
  }, [dtmfPairsInput, engineState]);

  const handleReplayDtmfPairs = useCallback(() => {
    if (isReplayingDtmf) {
      stopDtmfPlayback();
      return;
    }
    if (engineState.status !== "ready" || !dtmfDecodedResult.ok) {
      return;
    }
    const symbols = dtmfDecodedResult.value
      .split("")
      .filter(Boolean)
      .slice(0, MAX_DTMF_REPLAY_SYMBOLS);
    if (symbols.length === 0) {
      return;
    }

    stopDtmfPlayback();
    setIsReplayingDtmf(true);

    symbols.forEach((sym, idx) => {
      scheduleTrackedTimer(() => {
        const lookup = engineState.engine.dtmfFrequencies(sym);
        if (lookup.ok) {
          setActiveDtmfKey(sym);
          setLastDtmfTelemetry(
            `REPLAY ${sym}  ·  ${lookup.value.low_hz} Hz + ${lookup.value.high_hz} Hz`
          );
          if (!dtmfMutedRef.current) {
            scheduleTrackedDtmfTone(
              lookup.value.low_hz,
              lookup.value.high_hz,
              160
            );
          }
        }
      }, idx * 230);
    });

    scheduleTrackedTimer(() => {
      setIsReplayingDtmf(false);
      setActiveDtmfKey(null);
    }, symbols.length * 230 + 60);
  }, [
    dtmfDecodedResult,
    engineState,
    isReplayingDtmf,
    scheduleTrackedDtmfTone,
    scheduleTrackedTimer,
    stopDtmfPlayback,
  ]);

  const handleTogglePlayFrames = useCallback(() => {
    setIsPlayingFrames((prev) => {
      if (!prev && prefersReduced && frameIndex >= FRAME_CLUE_PRESETS.length - 1) {
        setFrameIndex(0);
      }
      return !prev;
    });
  }, [frameIndex, prefersReduced]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="font-mono text-[11px] tracking-[0.16em] text-zinc-500 uppercase">
            Signal Intelligence · Web Audio DSP + Rust WASM
          </span>
          <h1 className="mt-1 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-3xl font-semibold tracking-[-0.04em] text-transparent sm:text-4xl">
            Signal &amp; Spectrogram Lab
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Signal Lab modules"
          className="flex flex-wrap items-center gap-1.5 rounded-3xl border border-white/[0.08] bg-[#0a0a0a] p-1.5"
        >
          {MODE_TABS.map((tab, tabIdx) => {
            const isSelected = activeMode === tab.id;
            return (
              <button
                key={tab.id}
                ref={(node) => {
                  tabRefs.current[tab.id] = node;
                }}
                id={`signal-tab-${tab.id}`}
                type="button"
                role="tab"
                tabIndex={isSelected ? 0 : -1}
                aria-selected={isSelected}
                aria-controls={`signal-panel-${tab.id}`}
                onClick={() => setActiveMode(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, tabIdx)}
                className={[
                  "inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-xs font-medium transition-colors",
                  FOCUS_RING_CLASS,
                  isSelected
                    ? "bg-white text-black"
                    : "text-zinc-400 hover:bg-white/[0.06] hover:text-white",
                ].join(" ")}
              >
                {tab.id === "morse" ? (
                  <Waves className="h-3.5 w-3.5" aria-hidden="true" />
                ) : tab.id === "spectrogram" ? (
                  <AudioWaveform className="h-3.5 w-3.5" aria-hidden="true" />
                ) : tab.id === "sstv" ? (
                  <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        id={`signal-panel-${activeMode}`}
        role="tabpanel"
        aria-labelledby={`signal-tab-${activeMode}`}
      >
        {activeMode === "morse" ? (
          <MorseTapperView engineState={engineState} />
        ) : null}

        {activeMode === "spectrogram" ? (
          <div className="space-y-5">
            <ObsidianCard>
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <span className="font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase">
                      Additive 5x7 Harmonic Synthesizer &amp; STFT Waterfall
                    </span>
                    <h2 className="mt-0.5 text-lg font-medium text-white">
                      Audio Spectrogram Studio
                    </h2>
                  </div>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="max-w-full truncate rounded-full border border-white/[0.08] bg-[#111111] px-3 py-1 font-mono text-[11px] text-zinc-300">
                      {audioSource.label}
                    </span>
                    <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 font-mono text-[11px] text-[#4ade80]">
                      {audioSource.sampleRate} Hz ·{" "}
                      {audioSource.durationSec.toFixed(2)}s
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                  <div className="flex flex-col gap-2 sm:flex-row lg:col-span-7">
                    <label htmlFor="spec-phrase-input" className="sr-only">
                      Secret spectrogram phrase
                    </label>
                    <input
                      id="spec-phrase-input"
                      type="text"
                      maxLength={SPECTROGRAM_MAX_CHARS}
                      value={phraseInput}
                      onChange={(event) =>
                        setPhraseInput(event.target.value.toUpperCase())
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          handleSynthesizePhrase();
                        }
                      }}
                      placeholder="ENTER PHRASE (A-Z, 0-9, -, :)"
                      className="min-h-11 flex-1 rounded-2xl border border-white/[0.08] bg-[#111111] px-4 font-mono text-sm tracking-wider text-white placeholder:text-zinc-600 focus:border-white/[0.25] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSynthesizePhrase}
                      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-xs font-medium text-black transition-colors hover:bg-zinc-200 ${FOCUS_RING_CLASS}`}
                    >
                      <AudioWaveform
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      Synthesize
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:col-span-5 lg:justify-end">
                    <button
                      type="button"
                      onClick={handleTogglePlaySpectrogram}
                      disabled={audioSource.samples.length === 0}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-black transition-colors hover:bg-zinc-200 disabled:opacity-40 ${FOCUS_RING_CLASS}`}
                    >
                      {isPlayingSpec ? (
                        <>
                          <Square className="h-3.5 w-3.5" aria-hidden="true" />
                          Stop
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          Play Audio
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadWav}
                      disabled={audioSource.samples.length === 0}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#111111] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.22] disabled:opacity-40 ${FOCUS_RING_CLASS}`}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      .WAV
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".wav,.mp3,.ogg,audio/wav,audio/mpeg,audio/ogg"
                      onChange={handleAudioUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#111111] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.22] ${FOCUS_RING_CLASS}`}
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      Upload Audio
                    </button>
                  </div>
                </div>

                {uploadError ? (
                  <div
                    role="alert"
                    className="rounded-2xl border border-white/[0.12] bg-[#111111] px-4 py-2.5 font-mono text-xs text-zinc-300"
                  >
                    {uploadError}
                  </div>
                ) : null}

                <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#050506]">
                  <canvas
                    ref={specCanvasRef}
                    role="img"
                    width={760}
                    height={240}
                    onPointerMove={handleSpecPointerMove}
                    onPointerLeave={() => setProbe(null)}
                    className="block h-56 w-full cursor-crosshair sm:h-64"
                    aria-label="Live audio spectrogram waterfall"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#0a0a0a] px-4 py-2 font-mono text-[11px] text-zinc-400">
                    <span>
                      BAND: {SPECTROGRAM_DEFAULT_MIN_HZ}–
                      {SPECTROGRAM_DEFAULT_MAX_HZ} Hz · FFT{" "}
                      {spectrogramData.fftSize} · {spectrogramData.frames} FRAMES
                    </span>
                    <span className="text-zinc-200">
                      {probe
                        ? `CURSOR: ${probe.freqHz} Hz @ ${probe.timeSec.toFixed(2)}s`
                        : "HOVER WATERFALL TO INSPECT FREQUENCY"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex min-h-11 items-center gap-2 rounded-full border border-white/[0.08] bg-[#111111] px-4 font-mono text-[11px] text-zinc-300">
                      <span>CONTRAST {contrast.toFixed(2)}</span>
                      <input
                        type="range"
                        min={0.6}
                        max={2.6}
                        step={0.05}
                        value={contrast}
                        onChange={(event) =>
                          setContrast(
                            clampFinite(
                              Number(event.target.value),
                              0.6,
                              2.6,
                              1.35
                            )
                          )
                        }
                        className="min-h-11 w-24 cursor-pointer accent-white"
                      />
                    </label>
                    <label className="flex min-h-11 items-center gap-2 rounded-full border border-white/[0.08] bg-[#111111] px-4 font-mono text-[11px] text-zinc-300">
                      <span>GAIN {gain.toFixed(2)}x</span>
                      <input
                        type="range"
                        min={0.5}
                        max={3}
                        step={0.05}
                        value={gain}
                        onChange={(event) =>
                          setGain(
                            clampFinite(Number(event.target.value), 0.5, 3, 1.45)
                          )
                        }
                        className="min-h-11 w-24 cursor-pointer accent-white"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-white/[0.08] bg-[#111111] p-1 sm:flex-nowrap sm:rounded-full">
                    <button
                      type="button"
                      aria-pressed={palette === "obsidian"}
                      onClick={() => setPalette("obsidian")}
                      className={[
                        "min-h-11 rounded-full px-4 text-xs font-medium transition-colors",
                        FOCUS_RING_CLASS,
                        palette === "obsidian"
                          ? "bg-white text-black"
                          : "text-zinc-400 hover:text-white",
                      ].join(" ")}
                    >
                      Obsidian Mono
                    </button>
                    <button
                      type="button"
                      aria-pressed={palette === "emerald"}
                      onClick={() => setPalette("emerald")}
                      className={[
                        "min-h-11 rounded-full px-4 text-xs font-medium transition-colors",
                        FOCUS_RING_CLASS,
                        palette === "emerald"
                          ? "bg-[#4ade80] text-black"
                          : "text-zinc-400 hover:text-white",
                      ].join(" ")}
                    >
                      Phosphor Emerald
                    </button>
                  </div>
                </div>
              </div>
            </ObsidianCard>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <ObsidianCard className="lg:col-span-7">
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase">
                        24-Frame ARG Transmission Reel
                      </span>
                      <h2 className="mt-0.5 flex items-center gap-2 text-base font-medium text-white">
                        <Film
                          className="h-4 w-4 text-zinc-400"
                          aria-hidden="true"
                        />
                        Frame-by-Frame Clue Scrubber
                      </h2>
                    </div>
                    <span
                      className={[
                        "rounded-full border px-3 py-1 font-mono text-[11px]",
                        currentFrame.isAnomaly
                          ? "border-emerald-400/30 bg-emerald-400/15 text-[#4ade80]"
                          : "border-white/[0.08] bg-[#111111] text-zinc-300",
                      ].join(" ")}
                    >
                      FRAME {String(currentFrame.frameNumber).padStart(2, "0")}{" "}
                      / 24
                    </span>
                  </div>

                  <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#050506]">
                    <canvas
                      ref={frameCanvasRef}
                      role="img"
                      width={600}
                      height={220}
                      className="block h-52 w-full"
                      aria-label={`ARG reel frame ${currentFrame.frameNumber} of 24`}
                    />
                  </div>

                  <div className="rounded-2xl border border-white/[0.08] bg-[#111111] px-4 py-3 font-mono text-xs text-zinc-300">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={
                          currentFrame.isAnomaly
                            ? "text-[#4ade80]"
                            : "text-zinc-300"
                        }
                      >
                        {currentFrame.caption}
                      </span>
                      <span className="text-zinc-500">
                        {currentFrame.timecode}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlayingFrames(false);
                          setFrameIndex(
                            (prev) =>
                              (prev - 1 + FRAME_CLUE_PRESETS.length) %
                              FRAME_CLUE_PRESETS.length
                          );
                        }}
                        className={`inline-flex min-h-11 items-center gap-1 rounded-full border border-white/[0.08] bg-[#111111] px-3.5 text-xs font-medium text-zinc-200 hover:border-white/[0.22] ${FOCUS_RING_CLASS}`}
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        Prev
                      </button>
                      <button
                        type="button"
                        onClick={handleTogglePlayFrames}
                        className={`inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-black hover:bg-zinc-200 ${FOCUS_RING_CLASS}`}
                      >
                        {isPlayingFrames ? (
                          <>
                            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                            Pause
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5" aria-hidden="true" />
                            Play Reel
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlayingFrames(false);
                          setFrameIndex(
                            (prev) => (prev + 1) % FRAME_CLUE_PRESETS.length
                          );
                        }}
                        className={`inline-flex min-h-11 items-center gap-1 rounded-full border border-white/[0.08] bg-[#111111] px-3.5 text-xs font-medium text-zinc-200 hover:border-white/[0.22] ${FOCUS_RING_CLASS}`}
                      >
                        Next
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <label className="flex min-h-11 flex-1 items-center gap-3 rounded-full border border-white/[0.08] bg-[#111111] px-4 font-mono text-[11px] text-zinc-400">
                      <span className="shrink-0">SCRUB</span>
                      <input
                        type="range"
                        min={0}
                        max={FRAME_CLUE_PRESETS.length - 1}
                        value={frameIndex}
                        onChange={(event) => {
                          setIsPlayingFrames(false);
                          setFrameIndex(
                            Math.round(
                              clampFinite(
                                Number(event.target.value),
                                0,
                                FRAME_CLUE_PRESETS.length - 1,
                                0
                              )
                            )
                          );
                        }}
                        className="min-h-11 w-full cursor-pointer accent-white"
                        aria-label="Frame scrubber slider"
                      />
                    </label>
                  </div>
                </div>
              </ObsidianCard>

              <ObsidianCard className="lg:col-span-5">
                <div className="flex h-full flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase">
                        .VTT / .SRT Flash Cue Detector
                      </span>
                      <h2 className="mt-0.5 flex items-center gap-2 text-base font-medium text-white">
                        <Subtitles
                          className="h-4 w-4 text-zinc-400"
                          aria-hidden="true"
                        />
                        Subtitle Clue Inspector
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSubtitleText(DEFAULT_ARG_SUBTITLE_VTT)}
                        className={`min-h-11 rounded-full border border-white/[0.08] bg-[#111111] px-3 text-[11px] font-medium text-zinc-200 hover:border-white/[0.22] ${FOCUS_RING_CLASS}`}
                      >
                        ARG .VTT
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubtitleText(SAMPLE_ARG_SUBTITLE_SRT)}
                        className={`min-h-11 rounded-full border border-white/[0.08] bg-[#111111] px-3 text-[11px] font-medium text-zinc-200 hover:border-white/[0.22] ${FOCUS_RING_CLASS}`}
                      >
                        Sample .SRT
                      </button>
                    </div>
                  </div>

                  <label htmlFor="subtitle-track-input" className="sr-only">
                    Subtitle track input
                  </label>
                  <textarea
                    id="subtitle-track-input"
                    rows={5}
                    maxLength={SUBTITLE_MAX_CHARS}
                    value={subtitleText}
                    onChange={(event) =>
                      setSubtitleText(
                        event.target.value.slice(0, SUBTITLE_MAX_CHARS)
                      )
                    }
                    placeholder="Paste .vtt or .srt subtitle text to scan for <=250ms flash cues..."
                    className="w-full rounded-2xl border border-white/[0.08] bg-[#111111] p-3 font-mono text-xs leading-relaxed text-zinc-200 placeholder:text-zinc-600 focus:border-white/[0.25] focus:outline-none"
                  />

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-zinc-500">
                      <span>PARSED CUES ({parsedSubtitles.length})</span>
                      <span>THRESHOLD &le; 250ms</span>
                    </div>
                    <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                      {parsedSubtitles.length === 0 ? (
                        <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-3 font-mono text-xs text-zinc-500">
                          No valid VTT or SRT cue blocks detected.
                        </div>
                      ) : (
                        parsedSubtitles.map((cue) => (
                          <button
                            key={`${cue.index}-${cue.startMs}`}
                            type="button"
                            onClick={() => {
                              const estimatedFrame = Math.min(
                                FRAME_CLUE_PRESETS.length - 1,
                                Math.max(0, Math.round(cue.startMs / 42))
                              );
                              setIsPlayingFrames(false);
                              setFrameIndex(estimatedFrame);
                            }}
                            className={[
                              "min-h-11 w-full rounded-2xl border p-3 text-left transition-colors",
                              FOCUS_RING_CLASS,
                              cue.isFlashCue || cue.hiddenTag
                                ? "border-emerald-400/35 bg-emerald-400/[0.07] hover:border-emerald-400/60"
                                : "border-white/[0.08] bg-[#111111] hover:border-white/[0.2]",
                            ].join(" ")}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                              <span className="text-zinc-400">
                                #{cue.index} · {formatMs(cue.startMs)} →{" "}
                                {formatMs(cue.endMs)} ({cue.durationMs}ms)
                              </span>
                              {cue.hiddenTag ? (
                                <span className="rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-medium text-[#4ade80]">
                                  {cue.hiddenTag}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-1.5 font-mono text-xs break-words text-white">
                              {cue.text}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </ObsidianCard>
            </div>
          </div>
        ) : null}

        {activeMode === "sstv" ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <ObsidianCard className="lg:col-span-7">
              <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase">
                      Slow-Scan Television Demodulator
                    </span>
                    <h2 className="mt-0.5 text-lg font-medium text-white">
                      Martin M1 Scanline Receiver
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="rounded-full border border-white/[0.08] bg-[#111111] px-3 py-1 text-zinc-300">
                      VIS {sstvTransmission.metadata.visHex} · SYNC{" "}
                      {sstvTransmission.metadata.syncHz} Hz
                    </span>
                    <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-[#4ade80]">
                      {sstvProgress}% LOCKED
                    </span>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#050506]">
                  <canvas
                    ref={sstvCanvasRef}
                    role="img"
                    width={SSTV_WIDTH * 4}
                    height={SSTV_HEIGHT * 4}
                    className="block aspect-[3/2] w-full"
                    aria-label="SSTV decoded scanline canvas"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#0a0a0a] px-4 py-2 font-mono text-[11px] text-zinc-400">
                    <span className="min-w-0 break-all">
                      TX PAYLOAD:{" "}
                      <strong className="text-white">
                        {sstvTransmission.metadata.shiftedPayload}
                      </strong>
                    </span>
                    <span className="shrink-0">
                      {sstvTransmission.width}x{sstvTransmission.height} · SHIFT
                      +
                      {String(sstvTransmission.metadata.caesarShift).padStart(
                        2,
                        "0"
                      )}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="sstv-payload-input"
                      className="mb-1.5 block font-mono text-[11px] tracking-[0.12em] text-zinc-400 uppercase"
                    >
                      Transmission Text
                    </label>
                    <input
                      id="sstv-payload-input"
                      type="text"
                      maxLength={32}
                      value={sstvPayload}
                      onChange={(event) =>
                        setSstvPayload(event.target.value.toUpperCase())
                      }
                      className="min-h-11 w-full rounded-2xl border border-white/[0.08] bg-[#111111] px-4 font-mono text-sm text-white focus:border-white/[0.25] focus:outline-none"
                    />
                  </div>

                  <label className="flex min-h-11 flex-col justify-center gap-1 rounded-2xl border border-white/[0.08] bg-[#111111] px-4 py-2 font-mono text-xs text-zinc-300">
                    <div className="flex items-center justify-between">
                      <span>CAESAR SHIFT</span>
                      <span className="text-white">+{sstvShift}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={sstvShift}
                      onChange={(event) =>
                        setSstvShift(
                          Math.round(
                            clampFinite(Number(event.target.value), 0, 25, 0)
                          )
                        )
                      }
                      className="min-h-11 w-full cursor-pointer accent-white"
                    />
                  </label>

                  <label className="flex min-h-11 flex-col justify-center gap-1 rounded-2xl border border-white/[0.08] bg-[#111111] px-4 py-2 font-mono text-xs text-zinc-300">
                    <div className="flex items-center justify-between">
                      <span>RF STATIC / NOISE</span>
                      <span className="text-white">
                        {Math.round(sstvNoise * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={sstvNoise}
                      onChange={(event) =>
                        setSstvNoise(
                          clampFinite(Number(event.target.value), 0, 1, 0.18)
                        )
                      }
                      className="min-h-11 w-full cursor-pointer accent-white"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSstvScanNonce((n) => n + 1)}
                    className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-xs font-medium text-black hover:bg-zinc-200 ${FOCUS_RING_CLASS}`}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Re-Scan Image
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleSstvAudio}
                    className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-white/[0.08] bg-[#111111] px-5 text-xs font-medium text-zinc-200 hover:border-white/[0.22] ${FOCUS_RING_CLASS}`}
                  >
                    {isPlayingSstv ? (
                      <>
                        <Square className="h-3.5 w-3.5" aria-hidden="true" />
                        Stop Radio Chirp
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Preview SSTV Chirp
                      </>
                    )}
                  </button>
                </div>
              </div>
            </ObsidianCard>

            <ObsidianCard className="lg:col-span-5">
              <div className="flex h-full flex-col gap-4">
                <div>
                  <span className="font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase">
                    Shortwave Intercepts · Rust WASM Caesar Check
                  </span>
                  <h2 className="mt-0.5 text-lg font-medium text-white">
                    Numbers Station Broadcast Log
                  </h2>
                </div>

                <div className="space-y-2">
                  {NUMBERS_STATION_PRESETS.map((preset) => {
                    const selected = preset.id === activeStation?.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setSelectedStationId(preset.id);
                          setStationShift(1);
                        }}
                        className={[
                          "min-h-11 w-full rounded-2xl border p-3 text-left transition-colors",
                          FOCUS_RING_CLASS,
                          selected
                            ? "border-white/[0.3] bg-white/[0.08]"
                            : "border-white/[0.08] bg-[#111111] hover:border-white/[0.2]",
                        ].join(" ")}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-medium text-white">
                            {preset.name}
                          </span>
                          <span className="font-mono text-[11px] text-zinc-400">
                            {preset.frequencyLabel}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-[11px] text-zinc-400">
                          CALL {preset.callsign} · {preset.groups}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {activeStation ? (
                  <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="text-zinc-400">INTERCEPTED CIPHER</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSstvPayload(activeStation.expectedPlaintext);
                          setSstvShift(activeStation.expectedShift);
                          setSstvScanNonce((n) => n + 1);
                        }}
                        className={`inline-flex min-h-11 items-center rounded-full border border-white/[0.12] px-3.5 text-xs text-zinc-200 hover:border-white/[0.3] ${FOCUS_RING_CLASS}`}
                      >
                        Load in SSTV
                      </button>
                    </div>
                    <p className="font-mono text-sm tracking-widest break-words text-white">
                      {activeStation.cipherText}
                    </p>
                    <p className="text-xs text-zinc-400">{activeStation.hint}</p>

                    <label className="block pt-1 font-mono text-xs text-zinc-300">
                      <div className="mb-1 flex items-center justify-between">
                        <span>WASM CAESAR DECODE SHIFT</span>
                        <span className="text-white">-{stationShift}</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={25}
                        value={stationShift}
                        onChange={(event) =>
                          setStationShift(
                            Math.round(
                              clampFinite(Number(event.target.value), 1, 25, 1)
                            )
                          )
                        }
                        className="min-h-11 w-full cursor-pointer accent-white"
                      />
                    </label>

                    <div className="rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-3">
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 uppercase">
                          Live WASM Plaintext
                        </span>
                        {stationMatched ? (
                          <span className="rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2 py-0.5 font-mono text-[10px] text-[#4ade80]">
                            VERIFIED MATCH
                          </span>
                        ) : (
                          <span className="font-mono text-[10px] text-zinc-500">
                            TUNE SHIFT
                          </span>
                        )}
                      </div>
                      <div
                        role="status"
                        aria-live="polite"
                        className={[
                          "font-mono text-sm tracking-wider break-words",
                          stationMatched ? "text-[#4ade80]" : "text-zinc-200",
                        ].join(" ")}
                      >
                        {engineState.status !== "ready"
                          ? "Initializing WASM engine..."
                          : stationDecodedResult.ok
                            ? stationDecodedResult.value
                            : stationDecodedResult.error}
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </ObsidianCard>
          </div>
        ) : null}

        {activeMode === "dtmf" ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <ObsidianCard className="lg:col-span-6">
              <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase">
                      ITU-T Q.23 Dual-Tone Multi-Frequency
                    </span>
                    <h2 className="mt-0.5 text-lg font-medium text-white">
                      Tactile DTMF Keypad
                    </h2>
                  </div>
                  <button
                    type="button"
                    aria-pressed={dtmfMuted}
                    onClick={() => {
                      const next = !dtmfMuted;
                      dtmfMutedRef.current = next;
                      setDtmfMuted(next);
                      if (next) {
                        stopActiveDtmfTonesOnly();
                      }
                    }}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#111111] px-4 text-xs text-zinc-200 hover:border-white/[0.22] ${FOCUS_RING_CLASS}`}
                  >
                    {dtmfMuted ? (
                      <>
                        <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                        Muted
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Tone On
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#111111] px-4 py-3 font-mono text-xs">
                  <span className="min-w-0 break-words text-zinc-300">
                    {lastDtmfTelemetry}
                  </span>
                  <span
                    className={[
                      "shrink-0 rounded-full border px-2.5 py-0.5 text-[10px]",
                      activeDtmfKey
                        ? "border-emerald-400/35 bg-emerald-400/15 text-[#4ade80]"
                        : "border-white/[0.08] bg-[#0a0a0a] text-zinc-500",
                    ].join(" ")}
                  >
                    {activeDtmfKey ? "TONE TX" : "STANDBY"}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
                  {DTMF_ROWS.map((row, rowIdx) =>
                    row.map((sym, colIdx) => {
                      const lowHz = DTMF_LOW_BANDS[rowIdx] ?? 697;
                      const highHz = DTMF_HIGH_BANDS[colIdx] ?? 1209;
                      const isLit = activeDtmfKey === sym;
                      return (
                        <button
                          key={sym}
                          type="button"
                          aria-label={getDtmfKeyAriaLabel(sym, lowHz, highHz)}
                          onClick={() => handlePressDtmfKey(sym, rowIdx, colIdx)}
                          className={[
                            "flex min-h-16 min-w-0 flex-col items-center justify-center rounded-2xl border px-1 transition-all",
                            FOCUS_RING_CLASS,
                            isLit
                              ? "border-white bg-white text-black"
                              : "border-white/[0.1] bg-[#111111] text-white hover:border-white/[0.28] hover:bg-white/[0.07]",
                          ].join(" ")}
                        >
                          <span className="font-mono text-lg font-semibold">
                            {sym}
                          </span>
                          <span
                            className={[
                              "mt-0.5 truncate font-mono text-[9px] sm:text-[10px]",
                              isLit ? "text-zinc-700" : "text-zinc-500",
                            ].join(" ")}
                          >
                            {lowHz}+{highHz}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 font-mono text-[11px] text-zinc-400 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/[0.07] bg-[#111111] px-3 py-2">
                    LOW ROWS: {DTMF_LOW_BANDS.join(" · ")} Hz
                  </div>
                  <div className="rounded-xl border border-white/[0.07] bg-[#111111] px-3 py-2">
                    HIGH COLS: {DTMF_HIGH_BANDS.join(" · ")} Hz
                  </div>
                </div>
              </div>
            </ObsidianCard>

            <ObsidianCard className="lg:col-span-6">
              <div className="flex h-full flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase">
                        Rust WASM Tolerance Decoder (&plusmn;25 Hz)
                      </span>
                      <h2 className="mt-0.5 text-lg font-medium text-white">
                        Frequency-Pair Decoder
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setDtmfPairsInput(
                            "697:1209, 697+1336, 770:1477, 852+1633, 941:1477"
                          )
                        }
                        className={`min-h-11 rounded-full border border-white/[0.08] bg-[#111111] px-3.5 text-xs text-zinc-200 hover:border-white/[0.22] ${FOCUS_RING_CLASS}`}
                      >
                        Sample
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          stopDtmfPlayback();
                          setDtmfPairsInput("");
                        }}
                        className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#111111] px-3.5 text-xs text-zinc-400 hover:border-white/[0.22] hover:text-white ${FOCUS_RING_CLASS}`}
                      >
                        <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                        Clear
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="dtmf-pairs-input"
                      className="mb-1.5 block font-mono text-[11px] tracking-[0.12em] text-zinc-400 uppercase"
                    >
                      Frequency Pairs (low:high or low+high)
                    </label>
                    <textarea
                      id="dtmf-pairs-input"
                      rows={4}
                      maxLength={MAX_DTMF_PAIRS_CHARS}
                      value={dtmfPairsInput}
                      onChange={(event) =>
                        setDtmfPairsInput(
                          event.target.value.slice(0, MAX_DTMF_PAIRS_CHARS)
                        )
                      }
                      placeholder="e.g. 697:1209, 770+1336, 852:1477"
                      className="w-full rounded-2xl border border-white/[0.08] bg-[#111111] p-4 font-mono text-sm leading-relaxed text-white placeholder:text-zinc-600 focus:border-white/[0.25] focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                        WASM Decoded Sequence
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {dtmfDecodedResult.ok && dtmfDecodedResult.value ? (
                          <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-0.5 font-mono text-[10px] text-[#4ade80]">
                            DECODED
                          </span>
                        ) : null}
                        <button
                          type="button"
                          onClick={handleReplayDtmfPairs}
                          disabled={
                            engineState.status !== "ready" ||
                            !dtmfDecodedResult.ok ||
                            !dtmfDecodedResult.value
                          }
                          className={`inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-black hover:bg-zinc-200 disabled:opacity-40 ${FOCUS_RING_CLASS}`}
                        >
                          {isReplayingDtmf ? (
                            <>
                              <Square className="h-3 w-3" aria-hidden="true" />
                              Stop
                            </>
                          ) : (
                            <>
                              <Play className="h-3 w-3" aria-hidden="true" />
                              Replay Tones
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <div
                      role="status"
                      aria-live="polite"
                      className="min-h-24 rounded-2xl border border-white/[0.08] bg-[#111111] p-4 font-mono text-xl tracking-[0.22em] break-all text-white"
                    >
                      {engineState.status !== "ready" ? (
                        <span className="text-xs tracking-normal text-zinc-500">
                          Initializing WASM DTMF decoder...
                        </span>
                      ) : dtmfDecodedResult.ok ? (
                        dtmfDecodedResult.value || (
                          <span className="text-xs tracking-normal text-zinc-600">
                            Tap keypad keys or paste frequency pairs...
                          </span>
                        )
                      ) : (
                        <span className="text-xs tracking-normal text-zinc-400">
                          {dtmfDecodedResult.error}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </ObsidianCard>
          </div>
        ) : null}
      </div>
    </div>
  );
}
