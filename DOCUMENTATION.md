# Eincryptor Technical Documentation

This document describes the internal architecture, data flow, runtime boundaries, cryptographic algorithms, audio synthesis, security guardrails, offline caching, and verification pipelines of **Eincryptor**.

For a non-technical overview and quick-start guide, see [README.md](./README.md).

---

## 1. System Architecture

Eincryptor separates **deterministic computation** (Rust compiled to WebAssembly) from **qualitative evaluation** (Llama 3.3 70B via Groq). Both the browser client and the Next.js Node.js API route execute the identical compiled `eincryptor_core_bg.wasm` binary so cipher transformations never rely on JavaScript reimplementations or LLM character math.

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Client (Next.js 15 App Router + React 19 + Tailwind CSS v4 + Motion)    │
│                                                                         │
│  Overview ── Cipher Lab ── Morse Tapper ── Visual Codes ── AI Grader    │
│                 │               │               │              │        │
│                 ▼               ▼               ▼              ▼        │
│       src/lib/wasm-client.ts  morse-audio.ts  fingerspelling  fetch()   │
│                 │               │                               │       │
│                 ▼               ▼                               │       │
│  /wasm/eincryptor_core_bg.wasm  Web Audio API                   │       │
│       (cached by public/sw.js)  (650 Hz Sine CW)                │       │
└─────────────────────────────────────────────────────────────────┼───────┘
                                                                  │
                                                POST /api/grade   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Server (Next.js Node.js Route Handler — src/app/api/grade/route.ts)     │
│                                                                         │
│  1. Content-Type: application/json check (HTTP 415 on mismatch)         │
│  2. Fixed-window LRU rate limiter (20 req/60s, max 1,000 keys)          │
│  3. Bounded stream body reader (hard abort > 8,192 bytes -> HTTP 413)   │
│  4. Zod payload validation (prompt <= 1,500 chars, answer <= 200 chars) │
│  5. Stage 1: src/lib/wasm-server.ts -> verify_puzzle_solvability()      │
│  6. Layer 1 Prompt Guard: NFKC + [\p{Cf}\p{Cc}] strip + scope check     │
│  7. Stage 2: Groq API (llama-3.3-70b-versatile, json_object, 15s)       │
│  8. Layer 3 Output Validator: Zod discriminated union on `in_scope`     │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Repository Layout

| Path | Responsibility |
| --- | --- |
| `crates/eincryptor-core/` | Rust cryptographic core crate (`cdylib` + `rlib`) exporting WASM bindings via `wasm-bindgen` |
| `scripts/build-wasm.mjs` | Runs `wasm-pack build --target web --release`, strips generated `.gitignore`, copies `.wasm` to `public/wasm/` |
| `src/wasm/` | Generated JS/TS bindings (`eincryptor_core.js`, `eincryptor_core.d.ts`) and release `.wasm` binary |
| `src/lib/wasm-shared.ts` | Boundary-validated `EincryptorEngine` facade with `WasmResult<T>` discriminated union and Zod output parsing |
| `src/lib/wasm-client.ts` | Idempotent browser singleton initializing `/wasm/eincryptor_core_bg.wasm` |
| `src/lib/wasm-server.ts` | Idempotent Node.js singleton loading `src/wasm/eincryptor_core_bg.wasm` via `readFileSync` + `initSync` |
| `src/lib/morse-audio.ts` | Web Audio API sine-wave CW synthesizer and cancellable ITU playback queue |
| `src/lib/prompt-guard.ts` | Unicode NFKC normalization, control/format char stripping, XML delimiter escaping, hardened system messages, JSON output validator |
| `src/lib/rate-limit.ts` | Bounded-memory fixed-window per-client rate limiter with expired-first then LRU eviction |
| `src/lib/groq-client.ts` | Typed Groq chat completions client (`llama-3.3-70b-versatile`, `response_format: { type: "json_object" }`) |
| `src/app/api/grade/route.ts` | `POST /api/grade` Node.js route handler orchestrating Stage 1 WASM + Stage 2 Groq |
| `src/components/brand/` | `RaccoonBrandMark` (`16`/`32`/`64`/`512` PNG/SVG), `RaccoonAsciiHero`, and `RaccoonNavMonogram` (`RaccoonAsciiLogo.tsx`) |
| `src/components/layout/` | `NavigationShell` (desktop top pill nav + mobile floating bottom pill nav) and `ObsidianCard` |
| `src/components/views/` | `OverviewView`, `CipherLabView`, `MorseTapperView`, `VisualCodesView`, `PuzzleGraderView` |
| `src/data/` | Static reference tables (`fingerspelling.ts`, `morse-reference.ts`) cross-verified against Rust/WASM in tests |
| `src/hooks/` | `useWasmEngine` (client WASM lifecycle) and `usePwaStatus` (SW registration, asset precache handshake, online/offline state) |
| `src/types/` | Zod runtime schemas and inferred domain types (`cipher.ts`, `grader.ts`, `navigation.ts`) |
| `public/` | `manifest.json`, `sw.js`, `favicon.ico`, `icons/` (transparent RGBA PNGs + SVGs), `wasm/eincryptor_core_bg.wasm` |
| `tests/` | Vitest verification suites (`wasm.test.ts`, `fingerspelling.test.ts`, `morse-audio.test.ts`, `grade-api.test.ts`, `pwa.test.ts`) |

---

## 3. Deterministic Rust/WASM Core (`crates/eincryptor-core`)

### 3.1 Build & Optimization
`crates/eincryptor-core/Cargo.toml` compiles with:
- `crate-type = ["cdylib", "rlib"]` (`rlib` enables native `cargo test`; `cdylib` emits the WebAssembly module).
- Release profile: `opt-level = "s"` and `lto = true` (`wasm-opt = false` in `package.metadata.wasm-pack.profile.release` for reproducible local/CI builds without external Binaryen downloads).
- `scripts/build-wasm.mjs` runs `wasm-pack build crates/eincryptor-core --target web --out-dir src/wasm --release` and mirrors `eincryptor_core_bg.wasm` into `public/wasm/eincryptor_core_bg.wasm`.

### 3.2 Exported WASM Functions (`crates/eincryptor-core/src/lib.rs`)

| Export | Rust Signature | Behavior & Constraints |
| --- | --- | --- |
| `caesar_encode` | `(input: &str, shift: u8) -> Result<String, JsValue>` | Shifts ASCII `A-Z` / `a-z` forward by `shift` (`1..=25`), preserving case and non-letters. Rejects shifts outside `1..=25`. |
| `caesar_decode` | `(input: &str, shift: u8) -> Result<String, JsValue>` | Inverse Caesar shift (`26 - shift`), validated for `1..=25`. |
| `atbash_transform` | `(input: &str) -> String` | Symmetric involution (`A<->Z`, `a<->z`), preserving case and non-letters. |
| `base64_encode` | `(input: &str) -> String` | Standard RFC 4648 Base64 encoding of UTF-8 bytes. |
| `base64_decode` | `(input: &str) -> Result<String, JsValue>` | Strips all whitespace, decodes Base64, validates UTF-8. |
| `a1z26_encode` | `(input: &str) -> String` | Maps ASCII letters `A=1..Z=26`, joining letters with `-` and words with spaces. |
| `a1z26_decode` | `(input: &str) -> Result<String, JsValue>` | Splits words on `/`, `\n`, or whitespace; tokens on `-` or `,`; requires ASCII digits in `1..=26`. Rejects empty/malformed separators (`---`, `-1`, `1.5`, `+1`, `8--5`). |
| `morse_encode` | `(input: &str) -> String` | Encodes ITU Morse (`A-Z`, `0-9`, punctuation), separating letters by `" "` and words by `" / "`. |
| `morse_decode` | `(input: &str) -> Result<String, JsValue>` | Normalizes Unicode dots/dashes and triple-space word breaks; rejects unknown sequences or delimiter-only input (`"/"`). |
| `braille_lookup` | `(bits: u8) -> char` | Direct 6-dot bitmask lookup (`0x00..=0x3F`, where Dot `n` = `1 << (n - 1)`). Returns `'\u{FFFD}'` for unmapped or `>= 64` values without masking. |
| `verify_puzzle_solvability` | `(prompt: &str, cipher: &str, answer: &str) -> Result<JsValue, JsValue>` | Serializes `SolvabilityResult` via `serde-wasm-bindgen`. |

### 3.3 Solvability Engine (`crates/eincryptor-core/src/solvability.rs`)
1. **Candidate Extraction**: Extracts candidate ciphertexts from `prompt`: full trimmed prompt, each line, substrings after every `:` delimiter (supporting timestamps such as `12:30 - Clue: ...`), `"..."` / `` `...` `` spans, and `'...'` spans while skipping intra-word apostrophes in contractions (e.g., `Don't`).
2. **Cipher Execution**: Dispatches to `caesar` (sweeping `1..=25`), `atbash`, `base64`, `a1z26`, `morse`, `braille` (Unicode `U+2800..=U+283F`), or `auto` (ordered: `base64 -> morse -> a1z26 -> braille -> atbash -> caesar`).
3. **False-Positive Protection**:
   - `caesar` and `atbash` require at least one ASCII alphabetic character and `decoded != candidate`, rejecting digit-only invariance (e.g., `"12345"`).
   - Loose comparison preserves non-ASCII codepoints (`!ch.is_ascii()`) so emoji or accented expected answers never falsely match stripped ASCII text.

### 3.4 TypeScript Boundary Discipline (`src/lib/wasm-shared.ts`)
JavaScript `number` arguments crossing into Rust `u8` WASM parameters truncate modulo 256 (`val & 0xFF`). To prevent silent aliasing (such as `shift = 257` becoming `1` or `bits = 65` becoming `1`):
- `caesarEncode` and `caesarDecode` enforce `Number.isInteger(shift) && shift >= 1 && shift <= 25` prior to WASM invocation.
- `brailleLookup` enforces `Number.isInteger(bits) && bits >= 0 && bits <= 63`, returning `"\uFFFD"` otherwise.
- `verifyPuzzleSolvability` validates `cipher` with `CipherIdSchema` and parses the raw `serde-wasm-bindgen` return value through `SolvabilityResultSchema`, normalizing Rust `Option<u8>::None` (`undefined`) into canonical `number | null`.
- `createEngine()` guards against uninitialized invocation before `init()` / `initSync()`.

---

## 4. Web Audio Morse Synthesizer (`src/lib/morse-audio.ts`)

- **Waveform**: Pure sine wave (`OscillatorNode.type = "sine"`), default `650 Hz` (UI range `400–900 Hz`, synth bounds `300–1200 Hz`), shaped with an exponential `GainNode` ramp (`0.0001 -> 0.22` over `8 ms` attack, `10 ms` release) to eliminate DC clicks.
- **Tap Detection (`MorseTapperView.tsx`)**:
  - Hold duration measured with `performance.now()` on pointer (`onPointerDown` / `onPointerUp`) and keyboard (`Space` / `Enter`).
  - `duration <= 180 ms` (`MORSE_DASH_THRESHOLD_MS`) emits `.`; `duration > 180 ms` emits `-`.
  - Idle silence of `650 ms` (`MORSE_LETTER_GAP_MS`) commits the pending symbol into the sequence.
  - State `{ sequence, pending }` is stored as a single atomic `MorseBufferState` object so React StrictMode double-invoked updaters never duplicate tapped letters.
  - `onPointerCancel` and `onBlur` abort active tones cleanly without emitting spurious symbols.
- **ITU Playback Queue**:
  - Encodes exact ITU spacing: `1` unit intra-character, `3` units inter-letter, `7` units inter-word (`/`).
  - Stores every scheduled `{ osc, gain }` pair in `scheduledTones`; `stopQueue()`, `setMuted(true)`, and `dispose()` immediately cancel and disconnect all scheduled oscillators and clear pending visual timeouts.

---

## 5. Visual Codes (`src/components/views/VisualCodesView.tsx`)

### 5.1 6-Dot Braille Bitmask Matrix
- Layout follows standard Braille cell numbering: left column dots `1` (`0x01`), `2` (`0x02`), `3` (`0x04`); right column dots `4` (`0x08`), `5` (`0x10`), `6` (`0x20`).
- Toggling any dot XORs its bit (`bits ^ bit`) and resolves the character live through `engine.brailleLookup(bits)` alongside the Unicode Braille glyph (`String.fromCodePoint(0x2800 + (bits & 0x3f))`).

### 5.2 ASL & FSL Fingerspelling (`src/data/fingerspelling.ts`)
- `SIGN_ALPHABET` encodes 28 finger-posture records (`thumb`, `index`, `middle`, `ring`, `pinky` states + optional motion cue `arc | wave | trace | tilt`), rendered into monochrome geometric SVGs by `HandGlyph.tsx`.
- `getAlphabetForVariant("asl")` returns the 26 standard English ASL letters; `getAlphabetForVariant("fsl")` includes Filipino Sign Language `Ñ` and the `NG` digraph with regional cues.
- `tokenizeForFingerspelling` normalizes input with `.normalize("NFC").toUpperCase()` so decomposed `N\u0303` sequences (common on macOS/iOS) map accurately to `Ñ`, and greedily matches `NG` in FSL mode.

---

## 6. Hybrid AI Puzzle Grader & Prompt Guard (`/api/grade`)

### 6.1 Request Lifecycle (`src/app/api/grade/route.ts`)
1. **Media Type Gate**: Rejects requests whose `Content-Type` does not start with `application/json` with HTTP `415` (blocks CORS-safelisted `text/plain` cross-origin POSTs).
2. **Client Identification & Rate Limiting (`src/lib/rate-limit.ts`)**: Extracts platform-trusted IP (`cf-connecting-ip`, `x-vercel-forwarded-for`, `x-real-ip`, or rightmost `x-forwarded-for`), truncates to `64` chars, and enforces a fixed window of `20` requests per `60,000 ms`. The in-memory `Map` is capped at `1,000` tracked clients using expired-first pruning followed by LRU eviction.
3. **Bounded Stream Reader**: Checks `Content-Length` upfront and reads `request.body.getReader()` incrementally, cancelling the stream and returning HTTP `413` immediately if bytes exceed `8,192`.
4. **Schema Validation (`src/types/grader.ts`)**: `GradeRequestSchema` enforces `prompt` (`1..1500` chars), `answer` (`1..200` chars), and `cipher` (`CipherIdSchema`).
5. **Stage 1 — Deterministic WASM Proof**: Calls `getServerEngine().verifyPuzzleSolvability(...)` before any AI logic runs.
6. **Layer 1 Prompt Guard (`src/lib/prompt-guard.ts`)**:
   - Applies `.normalize("NFKC")` and strips Unicode `[\p{Cf}\p{Cc}]` (preserving `\t` and `\n`) **before** evaluating regex guards, neutralizing `\x00` smuggling, zero-width spaces, soft hyphens, bidi overrides, and fullwidth characters.
   - Rejects prompt-injection attempts, XML tag breakouts, roleplay directives, and non-crypto coding/general-chat prompts immediately with HTTP `200` and the canonical out-of-scope refusal JSON without invoking Groq.
7. **Stage 2 — Guarded Llama 3.3 Call (`src/lib/groq-client.ts`)**:
   - Wraps sanitized, `<`/`>`-escaped untrusted input in `<puzzle_submission>...</puzzle_submission>` and trusted WASM metadata in `<deterministic_proof>...</deterministic_proof>`.
   - Calls `https://api.groq.com/openai/v1/chat/completions` (`model: "llama-3.3-70b-versatile"`, `temperature: 0.2`, `max_tokens: 512`, `response_format: { type: "json_object" }`, 15-second `AbortSignal.timeout`).
   - Returns HTTP `503` alongside the completed Stage 1 `solvability` object when `GROQ_API_KEY` is unset.
8. **Layer 3 Server-Side Schema Enforcement (`validateGroqVerdictJson`)**:
   - Parses JSON strictly, normalizes any `in_scope: false` into the exact refusal shape (`fairness_score: null`, `difficulty: null`, `hints: []`), clamps `fairness_score` to `0..100`, verifies `difficulty` against `DifficultyTierSchema`, and requires exactly `3` non-empty hints.

### 6.2 Client Request Safety (`PuzzleGraderView.tsx`)
Uses an `AbortController` paired with a monotonic `requestSeqRef` counter to cancel in-flight requests on re-submit, preset switch, or unmount, and handles non-JSON upstream error responses cleanly without misclassifying them as offline failures.

---

## 7. Brand Assets, Responsive Sizing & Offline PWA

- **Icon Pipeline**: Transparent RGBA `512x512` (`icon-512.png`) and scaled transparent PNGs (`16`, `32`, `64`, `192`), full-bleed dark-emerald maskable `512x512` (`icon-maskable-512.png`), `180x180` Apple touch icon (`apple-touch-icon.png`), dual-entry `public/favicon.ico` (`16x16` + `32x32`), and scalable vector SVGs (`icon.svg`, `icon-maskable.svg`).
- **`RaccoonBrandMark` (`src/components/brand/RaccoonBrandMark.tsx`)**: Renders `16`, `32`, `64`, or `512` px variants using `next/image` with `unoptimized` (serving directly from Service Worker cache offline), preserving `1:1` aspect ratio (`aspect-square`), class-based light/dark theming (`@custom-variant dark (&:where(.dark, .dark *));` in `src/app/globals.css`), and clean ARIA semantics.
- **Service Worker (`public/sw.js`, cache `eincryptor-shell-v3`)**:
  - `install`: Precaches `PRECACHE_URLS` (`/`, `/favicon.ico`, `/manifest.json`, `/wasm/eincryptor_core_bg.wasm`, and the 8 core `/icons/*` PNG/SVG assets), then parses `/` HTML and linked CSS to precache all `/_next/static/` JS chunks, CSS bundles, and self-hosted `.woff2` fonts on first visit.
  - `activate`: Deletes obsolete caches (`key !== CACHE_NAME`) and claims clients.
  - `message`: Accepts `CACHE_ASSETS` lists of `/_next/static/` paths discovered via `performance.getEntriesByType("resource")` in `usePwaStatus`.
  - `fetch`: Bypasses non-GET requests, cross-origin URLs, and `/api/*`. Serves cached WASM/icons/manifest (with `{ ignoreSearch: true }`) and `/_next/static/*` cache-first; uses network-first with cached fallback for navigations. All writes check `status === 200 && type === "basic"` and execute inside `event.waitUntil(...catch(() => {}))`.

---

## 8. Verification & Quality Gates

Automated checks enforce strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), ESLint (`next/core-web-vitals`, `next/typescript`), and the Rust/Vitest suites below; zero inline comments in source files is enforced during pstack code reviews:

| Suite | Command | Coverage |
| --- | --- | --- |
| Rust Unit Tests | `npm run test:rust` | 19 tests across Caesar, Atbash, Base64, A1Z26, Morse, Braille, and Solvability |
| WASM Bridge | `npm test` (`tests/wasm.test.ts`) | 7 tests including `u8` truncation guards (`257`, `-255`, `1.5`, `NaN`) and Braille range guards |
| Visual & Morse Data | `npm test` (`tests/fingerspelling.test.ts`) | 3 tests verifying ASL/FSL counts, `NG` digraph, NFD `Ñ`, and 1:1 Braille/Morse WASM parity |
| Web Audio Synth | `npm test` (`tests/morse-audio.test.ts`) | 2 tests verifying ITU 7-unit word gaps and immediate oscillator cancellation on stop/mute |
| Grader & Prompt Guard | `npm test` (`tests/grade-api.test.ts`) | 9 tests covering 415/413/400/503, streaming abort, control/Unicode/XML smuggling, rate-limit cap, Groq JSON validation |
| PWA & Service Worker | `npm test` (`tests/pwa.test.ts`) | 3 tests verifying PNG IHDR/IDAT alpha transparency, `favicon.ico` header, and Node `vm` SW install/activate/offline/206/quota flows |
