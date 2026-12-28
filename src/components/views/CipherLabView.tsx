"use client";

import { ArrowLeftRight, Check, Copy, Eraser, Layers } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ObsidianCard } from "@/components/layout/ObsidianCard";
import { ELDER_FUTHARK_RUNES } from "@/data/runes";
import type { WasmEngineState } from "@/hooks/useWasmEngine";

type WorkbenchCipher =
  | "caesar"
  | "runic"
  | "vigenere"
  | "atbash"
  | "base64"
  | "a1z26"
  | "morse"
  | "hex"
  | "binary"
  | "railfence"
  | "rot47";

type CodecDirection = "encode" | "decode";

interface CipherLabViewProps {
  readonly engineState: WasmEngineState;
  readonly guidedCipher?: WorkbenchCipher;
}

const CIPHER_OPTIONS: readonly {
  readonly id: WorkbenchCipher;
  readonly label: string;
  readonly sampleInput: string;
  readonly sampleDirection: CodecDirection;
}[] = [
  {
    id: "caesar",
    label: "Caesar",
    sampleInput: "KHOOR ZRUOG",
    sampleDirection: "decode",
  },
  {
    id: "runic",
    label: "Runic",
    sampleInput: "ᚦᛁᛜ ᚱᚢᚾᛖ",
    sampleDirection: "decode",
  },
  {
    id: "vigenere",
    label: "Vigenère",
    sampleInput: "Lxfopv ef Rnhr!",
    sampleDirection: "decode",
  },
  {
    id: "atbash",
    label: "Atbash",
    sampleInput: "Vrmxibkgli",
    sampleDirection: "decode",
  },
  {
    id: "base64",
    label: "Base64",
    sampleInput: "T0JTSURJQU4gUkFDQ09PTg==",
    sampleDirection: "decode",
  },
  {
    id: "a1z26",
    label: "A1Z26",
    sampleInput: "8-5-12-12-15 1-18-7",
    sampleDirection: "decode",
  },
  {
    id: "morse",
    label: "Morse",
    sampleInput: "... --- ... / .- .-. --.",
    sampleDirection: "decode",
  },
  {
    id: "hex",
    label: "Hex",
    sampleInput: "4F 42 53 49 44 49 41 4E",
    sampleDirection: "decode",
  },
  {
    id: "binary",
    label: "Binary",
    sampleInput: "01000001 01010010 01000111",
    sampleDirection: "decode",
  },
  {
    id: "railfence",
    label: "Rail Fence",
    sampleInput: "WECRLTEERDSOEEFEAOCAIVDEN",
    sampleDirection: "decode",
  },
  {
    id: "rot47",
    label: "ROT47",
    sampleInput: "t:?4CJAE@C",
    sampleDirection: "decode",
  },
];

export function CipherLabView({
  engineState,
  guidedCipher,
}: CipherLabViewProps) {
  const [cipher, setCipher] = useState<WorkbenchCipher>("caesar");
  const [direction, setDirection] = useState<CodecDirection>("decode");
  const [shift, setShift] = useState<number>(3);
  const [vigenereKey, setVigenereKey] = useState<string>("LEMON");
  const [rails, setRails] = useState<number>(3);
  const [input, setInput] = useState<string>("KHOOR ZRUOG");
  const [showBruteForce, setShowBruteForce] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!guidedCipher) {
      return;
    }
    setCipher(guidedCipher);
    const preset = CIPHER_OPTIONS.find((item) => item.id === guidedCipher);
    if (preset) {
      setInput(preset.sampleInput);
      setDirection(preset.sampleDirection);
    }
  }, [guidedCipher]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const transformResult = useMemo(():
    | { readonly ok: true; readonly output: string }
    | { readonly ok: false; readonly error: string } => {
    if (engineState.status !== "ready") {
      return { ok: true, output: "" };
    }
    const { engine } = engineState;
    if (!input) {
      return { ok: true, output: "" };
    }

    switch (cipher) {
      case "caesar": {
        const res =
          direction === "encode"
            ? engine.caesarEncode(input, shift)
            : engine.caesarDecode(input, shift);
        return res.ok
          ? { ok: true, output: res.value }
          : { ok: false, error: res.error };
      }
      case "runic": {
        if (direction === "encode") {
          return { ok: true, output: engine.runicEncode(input) };
        }
        const res = engine.runicDecode(input);
        return res.ok
          ? { ok: true, output: res.value }
          : { ok: false, error: res.error };
      }
      case "vigenere": {
        const res =
          direction === "encode"
            ? engine.vigenereEncode(input, vigenereKey)
            : engine.vigenereDecode(input, vigenereKey);
        return res.ok
          ? { ok: true, output: res.value }
          : { ok: false, error: res.error };
      }
      case "atbash":
        return { ok: true, output: engine.atbashTransform(input) };
      case "base64": {
        if (direction === "encode") {
          return { ok: true, output: engine.base64Encode(input) };
        }
        const res = engine.base64Decode(input);
        return res.ok
          ? { ok: true, output: res.value }
          : { ok: false, error: res.error };
      }
      case "a1z26": {
        if (direction === "encode") {
          return { ok: true, output: engine.a1z26Encode(input) };
        }
        const res = engine.a1z26Decode(input);
        return res.ok
          ? { ok: true, output: res.value }
          : { ok: false, error: res.error };
      }
      case "morse": {
        if (direction === "encode") {
          return { ok: true, output: engine.morseEncode(input) };
        }
        const res = engine.morseDecode(input);
        return res.ok
          ? { ok: true, output: res.value }
          : { ok: false, error: res.error };
      }
      case "hex": {
        if (direction === "encode") {
          return { ok: true, output: engine.hexEncode(input) };
        }
        const res = engine.hexDecode(input);
        return res.ok
          ? { ok: true, output: res.value }
          : { ok: false, error: res.error };
      }
      case "binary": {
        if (direction === "encode") {
          return { ok: true, output: engine.binaryEncode(input) };
        }
        const res = engine.binaryDecode(input);
        return res.ok
          ? { ok: true, output: res.value }
          : { ok: false, error: res.error };
      }
      case "railfence": {
        const res =
          direction === "encode"
            ? engine.railFenceEncode(input, rails)
            : engine.railFenceDecode(input, rails);
        return res.ok
          ? { ok: true, output: res.value }
          : { ok: false, error: res.error };
      }
      case "rot47":
        return { ok: true, output: engine.rot47Transform(input) };
      default: {
        const _exhaustive: never = cipher;
        return _exhaustive;
      }
    }
  }, [cipher, direction, engineState, input, rails, shift, vigenereKey]);

  const bruteForceRows = useMemo(() => {
    if (
      !showBruteForce ||
      cipher !== "caesar" ||
      engineState.status !== "ready" ||
      !input.trim()
    ) {
      return [];
    }
    const rows: { readonly shift: number; readonly text: string }[] = [];
    for (let s = 1; s <= 25; s += 1) {
      const decoded = engineState.engine.caesarDecode(input, s);
      if (decoded.ok) {
        rows.push({ shift: s, text: decoded.value });
      }
    }
    return rows;
  }, [cipher, engineState, input, showBruteForce]);

  const handleSelectCipher = (next: WorkbenchCipher) => {
    setCipher(next);
    const preset = CIPHER_OPTIONS.find((item) => item.id === next);
    if (preset) {
      setInput(preset.sampleInput);
      setDirection(preset.sampleDirection);
    }
  };

  const handleSwap = () => {
    if (!transformResult.ok || !transformResult.output) {
      return;
    }
    setInput(transformResult.output);
    setDirection((prev) => (prev === "encode" ? "decode" : "encode"));
  };

  const handleCopy = async () => {
    if (!transformResult.ok || !transformResult.output) {
      return;
    }
    try {
      await navigator.clipboard.writeText(transformResult.output);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-[11px] tracking-[0.16em] text-zinc-500 uppercase">
            11 Deterministic Rust/WASM Codecs
          </span>
          <h1 className="mt-1 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-3xl font-semibold tracking-[-0.04em] text-transparent">
            Cipher Lab
          </h1>
        </div>
        <div className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-[#0a0a0a] p-1">
          {(["encode", "decode"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setDirection(mode)}
              className={[
                "min-h-10 rounded-full px-4 text-xs font-medium capitalize transition-colors",
                direction === mode
                  ? "bg-white text-black"
                  : "text-zinc-400 hover:text-white",
              ].join(" ")}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {CIPHER_OPTIONS.map((option) => {
          const active = option.id === cipher;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => handleSelectCipher(option.id)}
              className={[
                "min-h-11 rounded-full border px-4 text-xs font-medium transition-colors",
                active
                  ? "border-white bg-white text-black"
                  : "border-white/[0.08] bg-[#0a0a0a] text-zinc-300 hover:border-white/[0.2] hover:text-white",
              ].join(" ")}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {cipher === "caesar" ? (
        <ObsidianCard className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="caesar-shift-slider"
                  className="font-mono text-xs text-zinc-400 uppercase"
                >
                  Shift Offset (1-25)
                </label>
                <span className="rounded-full border border-white/[0.12] bg-[#111111] px-3 py-0.5 font-mono text-xs font-medium text-white">
                  ROT-{String(shift).padStart(2, "0")}
                </span>
              </div>
              <input
                id="caesar-shift-slider"
                type="range"
                min={1}
                max={25}
                value={shift}
                onChange={(event) => setShift(Number(event.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-zinc-800 accent-white"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShift(13)}
                className="min-h-11 rounded-full border border-white/[0.1] bg-[#111111] px-4 font-mono text-xs text-zinc-200 transition-colors hover:border-white/[0.25]"
              >
                ROT13
              </button>
              <button
                type="button"
                onClick={() => setShowBruteForce((prev) => !prev)}
                className={[
                  "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-xs font-medium transition-colors",
                  showBruteForce
                    ? "border-white bg-white text-black"
                    : "border-white/[0.1] bg-[#111111] text-zinc-200 hover:border-white/[0.25]",
                ].join(" ")}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                All 25 Shifts
              </button>
            </div>
          </div>
        </ObsidianCard>
      ) : null}

      {cipher === "vigenere" ? (
        <ObsidianCard className="p-4 sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <label
                htmlFor="vigenere-key-input"
                className="font-mono text-xs text-zinc-400 uppercase"
              >
                Keyword (A-Z)
              </label>
              {!/[A-Za-z]/.test(vigenereKey) ? (
                <p className="mt-1 font-mono text-[11px] text-zinc-300">
                  Enter at least one ASCII letter (A-Z).
                </p>
              ) : null}
            </div>
            <input
              id="vigenere-key-input"
              type="text"
              maxLength={48}
              value={vigenereKey}
              aria-invalid={!/[A-Za-z]/.test(vigenereKey)}
              onChange={(event) => setVigenereKey(event.target.value)}
              placeholder="Enter keyword..."
              className={[
                "min-h-11 w-full rounded-2xl border bg-[#111111] px-4 font-mono text-sm text-white uppercase placeholder:text-zinc-600 focus:outline-none sm:max-w-xs",
                !/[A-Za-z]/.test(vigenereKey)
                  ? "border-white/40"
                  : "border-white/[0.1] focus:border-white/30",
              ].join(" ")}
            />
          </div>
        </ObsidianCard>
      ) : null}

      {cipher === "railfence" ? (
        <ObsidianCard className="p-4 sm:p-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="rail-count-slider"
                className="font-mono text-xs text-zinc-400 uppercase"
              >
                Rail Count (2-10)
              </label>
              <span className="rounded-full border border-white/[0.12] bg-[#111111] px-3 py-0.5 font-mono text-xs font-medium text-white">
                {rails} RAILS
              </span>
            </div>
            <input
              id="rail-count-slider"
              type="range"
              min={2}
              max={10}
              value={rails}
              onChange={(event) => setRails(Number(event.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-zinc-800 accent-white"
            />
          </div>
        </ObsidianCard>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ObsidianCard>
          <div className="mb-3 flex items-center justify-between">
            <label
              htmlFor="cipher-input"
              className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase"
            >
              Input Payload
            </label>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-zinc-500">
                {input.length} chars
              </span>
              <button
                type="button"
                onClick={() => setInput("")}
                className="inline-flex min-h-11 items-center gap-1 rounded-full border border-white/[0.08] px-3.5 text-xs text-zinc-400 hover:border-white/[0.2] hover:text-white"
                aria-label="Clear input"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
            </div>
          </div>
          <textarea
            id="cipher-input"
            rows={6}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Enter plaintext or ciphertext..."
            className="w-full resize-none rounded-2xl border border-white/[0.08] bg-[#111111] p-4 font-mono text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
          />
          {cipher === "atbash" || cipher === "rot47" ? (
            <p className="mt-2 font-mono text-[11px] text-zinc-500">
              Symmetric transform: encode and decode apply the same involution.
            </p>
          ) : null}
        </ObsidianCard>

        <ObsidianCard>
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
              WASM Output
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSwap}
                disabled={!transformResult.ok || !transformResult.output}
                className="inline-flex min-h-11 items-center gap-1 rounded-full border border-white/[0.08] px-3.5 text-xs text-zinc-300 hover:border-white/[0.2] hover:text-white disabled:opacity-40"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                Swap
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                disabled={!transformResult.ok || !transformResult.output}
                className="inline-flex min-h-11 items-center gap-1 rounded-full bg-white px-3.5 text-xs font-medium text-black hover:bg-zinc-200 disabled:opacity-40"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>

          {transformResult.ok ? (
            <div
              role="status"
              aria-live="polite"
              className="min-h-[164px] rounded-2xl border border-white/[0.08] bg-[#111111] p-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap text-white"
            >
              {transformResult.output || (
                <span className="text-zinc-600">
                  Deterministic output will appear here...
                </span>
              )}
            </div>
          ) : (
            <div
              role="alert"
              className="min-h-[164px] rounded-2xl border border-zinc-700 bg-[#141414] p-4 font-mono text-xs text-zinc-300"
            >
              <p className="text-zinc-500 uppercase">
                WASM {direction === "encode" ? "Encode" : "Decode"} Rejection
              </p>
              <p className="mt-2 text-sm text-white">{transformResult.error}</p>
            </div>
          )}

          <div className="mt-3 flex items-center justify-between font-mono text-[11px] text-zinc-500">
            <span>ENGINE: EINCRYPTOR-CORE (WASM)</span>
            {transformResult.ok && transformResult.output ? (
              <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[10px] text-[#4ade80]">
                VALID
              </span>
            ) : null}
          </div>
        </ObsidianCard>
      </div>

      {cipher === "runic" ? (
        <ObsidianCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-medium text-white">
              Elder Futhark Runic Keypad
            </h2>
            <span className="font-mono text-[11px] text-zinc-500">
              {direction === "encode"
                ? "TAP TO APPEND LATIN"
                : "TAP TO APPEND RUNE"}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
            {ELDER_FUTHARK_RUNES.map((entry) => (
              <button
                key={entry.rune}
                type="button"
                onClick={() => {
                  const token =
                    direction === "encode" ? entry.latin : entry.rune;
                  setInput((prev) => `${prev}${token}`);
                }}
                className="flex min-h-14 flex-col items-center justify-center rounded-xl border border-white/[0.07] bg-[#111111] px-2 py-1.5 transition-colors hover:border-white/[0.25] hover:bg-white/[0.06]"
                aria-label={`${entry.name} (${entry.latin})`}
              >
                <span className="text-lg leading-none text-white">
                  {entry.rune}
                </span>
                <span className="mt-1 font-mono text-[10px] text-zinc-400">
                  {entry.latin}
                </span>
              </button>
            ))}
          </div>
        </ObsidianCard>
      ) : null}

      {showBruteForce && bruteForceRows.length > 0 ? (
        <ObsidianCard>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-medium text-white">
              Caesar Brute-Force Sweep (Shifts 1-25)
            </h2>
            <span className="font-mono text-[11px] text-zinc-500">
              CLICK ANY ROW TO APPLY SHIFT
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {bruteForceRows.map((row) => (
              <button
                key={row.shift}
                type="button"
                onClick={() => {
                  setShift(row.shift);
                  setDirection("decode");
                }}
                className={[
                  "flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2 text-left font-mono text-xs transition-colors",
                  row.shift === shift
                    ? "border-white/30 bg-white/[0.08] text-white"
                    : "border-white/[0.06] bg-[#111111] text-zinc-300 hover:border-white/[0.18]",
                ].join(" ")}
              >
                <span className="shrink-0 text-zinc-500">
                  +{String(row.shift).padStart(2, "0")}
                </span>
                <span className="truncate">{row.text}</span>
              </button>
            ))}
          </div>
        </ObsidianCard>
      ) : null}
    </div>
  );
}
