# Architecture

## System Overview

Eincryptor splits deterministic computation from qualitative puzzle evaluation so cryptographic transformations never rely on an LLM.

```text
Browser (PWA + Service Worker + BinaryPulseBackdrop)
  ├── Overview / Cipher Lab / Morse Tapper / Visual Codes
  │     └── src/lib/wasm-client.ts ──▶ /wasm/eincryptor_core_bg.wasm (Rust)
  ├── Audio Subsystems
  │     ├── src/lib/morse-audio.ts ──▶ Web Audio API (650 Hz Sine CW Synth + Queue)
  │     └── src/hooks/useDetectiveBgm.ts ──▶ /audio/detective-noir.mp3 (CC BY 4.0, lazy)
  └── AI Puzzle Grader
        └── POST /api/grade (Node.js Route Handler)
              ├── 1. Content-Type (application/json), Rate Limiter, Bounded Stream Reader (8 KB)
              ├── 2. src/lib/wasm-server.ts ──▶ eincryptor_core_bg.wasm (verify_puzzle_solvability)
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

### 2. Shared TypeScript WASM Bridge (`src/lib/wasm-*.ts`)
- `wasm-shared.ts`: Validates JS boundary arguments (`Number.isInteger` range checks for Caesar shifts, Braille bitmasks, and Rail Fence counts before WASM `u8` ABI) and validates `verify_puzzle_solvability` output with `SolvabilityResultSchema` (Zod).
- `wasm-client.ts`: Browser singleton calling `init({ module_or_path: "/wasm/eincryptor_core_bg.wasm" })`.
- `wasm-server.ts`: Node.js singleton loading `src/wasm/eincryptor_core_bg.wasm` via `readFileSync` and `initSync`, ensuring `/api/grade` executes the identical Rust binary as the browser.

### 3. Audio Subsystems
- `src/lib/morse-audio.ts`: Click-free sine-wave CW tones via `AudioContext`, `OscillatorNode`, and exponential `GainNode` envelopes with tracked cancellable playback oscillators and ITU 1/3/7 unit spacing.
- `src/hooks/useDetectiveBgm.ts`, `src/lib/bgm-prefs.ts`, `src/components/layout/BgmController.tsx`: Optional looping detective-noir BGM (`preload="none"`) with `localStorage`-persisted volume (`0%–100%`), autoplay-error handling, and mobile-safe popover controls.

### 4. Visual Codes (`src/data/fingerspelling.ts`, `src/components/visual/HandGlyph.tsx`)
- 6-dot Braille pad computes the 6-bit mask and queries Rust/WASM `brailleLookup`.
- ASL / FSL toggle switches between the 26-letter ASL alphabet and 28-glyph FSL alphabet (including `Ñ` with NFC normalization and the `NG` digraph), rendered with monochrome geometric SVG handshape diagrams.

### 5. Offline PWA (`public/manifest.json`, `public/sw.js`)
- Precaches `/`, `favicon.ico`, `manifest.json`, core PNG/SVG icons, `/wasm/eincryptor_core_bg.wasm`, and the Next.js `/_next/static/` JS chunks, CSS bundles, and self-hosted `.woff2` font files referenced by `/` on install (reinforced via `CACHE_ASSETS` message from `usePwaStatus`).
- Bypasses `/api/`, `/audio/`, and non-GET requests completely; guards cache writes with `status === 200 && type === "basic"` inside `event.waitUntil`.
