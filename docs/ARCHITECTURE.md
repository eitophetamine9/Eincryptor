# Architecture

## System Overview

Eincryptor splits deterministic computation from qualitative puzzle evaluation so cryptographic transformations never rely on an LLM.

```text
Browser (PWA + Service Worker v4 + BinaryPulseBackdrop + 11-Step Try-It Tutorial)
  ├── Overview / Cipher Lab / Signals Lab / Visual Codes / Logic Lab / OSINT Lab / ARG Hub
  │     ├── src/lib/wasm-client.ts ──▶ /wasm/eincryptor_core_bg.wasm (Rust — 31 exports)
  │     ├── src/lib/signal-dsp.ts ──▶ Radix-2 FFT Spectrogram, SSTV, Frames/Subtitles, DTMF
  │     ├── src/lib/image-forensics.ts + src/data/osint-cases.ts ──▶ Pixel/LSB Diff & Virtual FS
  │     └── src/components/views/ArgHubView.tsx ──▶ Famous ARGs Archive + /api/board (Cloudflare D1)
  ├── Audio Subsystems
  │     ├── src/lib/morse-audio.ts ──▶ Web Audio API (650 Hz Sine CW Synth + Queue)
  │     └── src/hooks/useDetectiveBgm.ts ──▶ /audio/detective-noir.mp3 (CC BY 4.0, lazy)
  └── AI Puzzle Grader
        └── POST /api/grade (Cloudflare Workers via vinext / Next.js Node.js locally)
              ├── 1. Content-Type (application/json), Rate Limiter, Bounded Stream Reader (8 KB)
              ├── 2. wasm-server-worker.ts (Workers) / wasm-server.ts (Node) ──▶ eincryptor_core_bg.wasm
              ├── 3. src/lib/prompt-guard.ts (NFKC + Unicode strip + Layer 1 Scope Check)
              └── 4. src/lib/groq-client.ts ──▶ Groq API (llama-3.3-70b-versatile, json_object)
                    └── Zod Output Schema Validation (in_scope discriminated union)
```

## Module Boundaries

### 1. Deterministic Core (`crates/eincryptor-core`)
- `caesar.rs`: Shifts ASCII alphabetic characters for `1..=25`, preserving case and non-letters.
- `atbash.rs`: Involution mirror (`A<->Z`, `a<->z`).
- `base64_codec.rs`: Standard Base64 UTF-8 encode/decode stripping all whitespace characters before decoding.
- `a1z26.rs`: Strict integer `1..=26` codec rejecting malformed separators, signs, decimals, and out-of-range tokens.
- `morse.rs`: ITU International Morse table rejecting unknown sequences and delimiter-only input.
- `braille.rs`: 6-dot bitmask lookup (`0x00..=0x3F`) returning `\uFFFD` for unmapped or out-of-range masks.
- `runic.rs`: Elder Futhark 24-rune codec supporting `TH` (`ᚦ`) and `NG` (`ᛜ`) digraphs.
- `vigenere.rs`: Polyalphabetic keyword cipher advancing key index only on ASCII letters.
- `hex_codec.rs`: Tokenized UTF-8 hexadecimal codec rejecting spliced/bare `0x` prefixes and odd-length tokens.
- `binary_codec.rs`: 8-bit binary UTF-8 codec validating binary octets.
- `rail_fence.rs`: UTF-8 `Vec<char>` zig-zag transposition across `2..=10` rails.
- `rot47.rs`: Symmetric printable ASCII (`33..=126`) rotation.
- `solvability.rs`: Extracts ciphertext candidates from puzzle prompts and deterministically verifies decoding across explicit and `auto` modes while filtering plaintext, punctuation-only, and digit-only false positives.
- `stego.rs`: Zero-width Unicode encode/decode (`U+200B`/`U+200C`/`U+200D`) and bounded PNG/JPEG/HTML forensic metadata & trailing-byte inspection (`MAX_CHUNKS=4096`, `MAX_ENTRIES=256`, `MAX_WARNINGS=64`).
- `dtmf.rs`: ITU-T Q.23 dual-tone frequency mapping (`0-9`, `*`, `#`, `A-D`) and `±25 Hz` frequency-pair sequence decoding.
- `logic_puzzles.rs`: Deterministic verifiers for Nonograms (`1..=15`), `4×4`/`6×6`/`9×9` Sudoku locks, `2..=5` Sliding Tile solvability parity, and finite state machines (`<= 256` transitions, `<= 64` inputs).

### 2. Shared TypeScript WASM Bridge (`src/lib/wasm-*.ts`)
- `wasm-shared.ts`: Validates JS boundary arguments (`Number.isInteger` range checks before WASM `u8` ABI and pre-WASM byte/dimension caps) and validates structured outputs with Zod (`SolvabilityResultSchema` and `src/types/forensics.ts`).
- `wasm-client.ts`: Browser singleton calling `init({ module_or_path: "/wasm/eincryptor_core_bg.wasm" })`.
- `wasm-server.ts` / `wasm-server-worker.ts`: Node.js (`readFileSync`) and Cloudflare Workers (`CompiledWasm` static import aliased by `vite.config.ts`) singletons calling `initSync`, ensuring `/api/grade` executes the identical Rust binary as the browser.

### 3. Audio & Signal Subsystems
- `src/lib/morse-audio.ts`: Click-free sine-wave CW tones via `AudioContext`, `OscillatorNode`, and exponential `GainNode` envelopes with tracked cancellable playback oscillators and ITU 1/3/7 unit spacing.
- `src/lib/signal-dsp.ts` & `src/components/views/SignalLabView.tsx`: Radix-2 FFT spectrogram waterfall, additive Text-to-Spectrogram `.WAV` synthesizer, 120×80 Martin M1 SSTV scanline & Numbers Station simulator, 24-frame + `.vtt`/`.srt` cue inspector, and Web Audio DTMF keyer.
- `src/hooks/useDetectiveBgm.ts`, `src/lib/bgm-prefs.ts`, `src/components/layout/BgmController.tsx`: Optional looping detective-noir BGM (`preload="none"`) with `localStorage`-persisted volume (`0%–100%`), autoplay-error handling, and mobile-safe popover controls.

### 4. Visual, Logic & OSINT Labs
- **Visual Codes (`src/data/fingerspelling.ts`, `src/components/visual/HandGlyph.tsx`)**: 6-dot Braille pad via Rust/WASM `brailleLookup` and ASL/FSL toggle (26 ASL / 28 FSL glyphs including NFC `Ñ` and greedy `NG`).
- **Logic Lab (`src/data/logic-puzzles.ts`, `src/components/views/LogicLabView.tsx`)**: Nonograms, uniquely solvable Coordinate Sudoku locks, 3×3 Sliding Tile puzzles, and 5-state DFAs verified by Rust/WASM, alongside deterministic TypeScript 6-shard Fragment Swap challenges and Sequence Coordinate Locks.
- **OSINT Lab (`src/lib/image-forensics.ts`, `src/data/osint-cases.ts`, `src/components/views/OsintLabView.tsx`)**: File metadata/zero-width inspector, RGBA Brightness/Contrast/Channel/LSB & pixel-diff heatmap lab, and Virtual Desktop Hunt shell.
- **ARG Hub & Dead-Drop Board (`src/data/famous-args.ts`, `src/components/views/ArgHubView.tsx`, `src/lib/board-store-worker.ts`, `/api/board`)**: Curated 10-entry Famous ARGs catalog and anonymous D1-backed dead-drop board (`eincryptor-board`) with strict HTTPS URL filtering (`src/lib/safe-url.ts`), constant-time SHA-256 answer checks, and parameterized SQL.

### 5. Offline PWA (`public/manifest.json`, `public/sw.js`)
- Production-only registration (`eincryptor-shell-v4`, auto-purging stale dev registrations/caches outside production); precaches `/`, `favicon.ico`, `manifest.json`, core PNG/SVG icons, `/wasm/eincryptor_core_bg.wasm`, and content-hashed Next.js & Vite `/_next/static/` / `/assets/` chunks, CSS bundles, WASM modules, and `.woff2` fonts.
- Bypasses `/api/`, `/audio/`, and non-GET requests completely; serves cached assets with `{ ignoreSearch: true }` and guards cache writes with `status === 200 && type === "basic"` inside `event.waitUntil`.
