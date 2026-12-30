# Eincryptor Technical Documentation

This document describes the internal architecture, data flow, runtime boundaries, cryptographic algorithms, audio synthesis, background music controls, security guardrails, offline caching, and verification pipelines of **Eincryptor**.

For a non-technical overview and quick-start guide, see [README.md](./README.md).

---

## 1. System Architecture

Eincryptor separates **deterministic computation** (Rust compiled to WebAssembly) from **qualitative evaluation** (Llama 3.3 70B via Groq). Both the browser client and the server route handler (running on either Cloudflare Workers `workerd` via `vinext` or Next.js Node.js locally) execute the identical compiled `eincryptor_core_bg.wasm` binary so cipher transformations never rely on JavaScript reimplementations or LLM character math.

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Client (Next.js 15 App Router + React 19 + Tailwind CSS v4 + Motion)    │
│  ├── BinaryPulseBackdrop (vertical Matrix binary rain + breathing)      │
│  ├── BgmController (lazy-loaded CC BY 4.0 detective noir loop + vol)    │
│  └── Overview ─ Ciphers ─ Signals ─ Visual ─ Logic ─ OSINT ─ Grader     │
│                   │          │         │       │       │        │       │
│                   ▼          ▼         ▼       ▼       ▼        ▼       │
│        wasm-client.ts  signal-dsp.ts  Braille/  WASM  image-   fetch    │
│        (31 Rust fns)   morse-audio.ts ASL/FSL  Logic forensics  │       │
│                   │          │         │       │       │        │       │
│                   ▼          ▼         ▼       ▼       ▼        │       │
│      /wasm/eincryptor_core_bg.wasm  Web Audio  Canvas + Virtual FS      │
│          (cached by public/sw.js v4)  CW/DTMF                           │
└─────────────────────────────────────────────────────────────────┼───────┘
                                                                  │
                                                POST /api/grade   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Server (Cloudflare Workers via vinext / Next.js Node.js locally)        │
│                                                                         │
│  1. Content-Type: application/json check (HTTP 415 on mismatch)         │
│  2. Fixed-window LRU rate limiter (20 req/60s, max 1,000 keys)          │
│  3. Bounded stream body reader (hard abort > 8,192 bytes -> HTTP 413)   │
│  4. Zod payload validation (prompt <= 1,500 chars, answer <= 200 chars) │
│  5. Stage 1: wasm-server-worker.ts / wasm-server.ts -> solvability()    │
│  6. Layer 1 Prompt Guard: NFKC + [\p{Cf}\p{Cc}] strip + scope check     │
│  7. Stage 2: Groq API (llama-3.3-70b-versatile, json_object, 15s)       │
│  8. Layer 3 Output Validator: Zod discriminated union on `in_scope`     │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Repository Layout

| Path | Responsibility |
| --- | --- |
| `crates/eincryptor-core/` | Rust cryptographic, forensics & logic crate (`cdylib` + `rlib`) exporting 31 WASM functions via `wasm-bindgen` |
| `scripts/build-wasm.mjs` | Runs `wasm-pack build --target web --release`, strips generated `.gitignore`, copies `.wasm` to `public/wasm/` |
| `src/wasm/` | Generated JS/TS bindings (`eincryptor_core.js`, `eincryptor_core.d.ts`) and release `.wasm` binary |
| `src/lib/wasm-shared.ts` | Boundary-validated `EincryptorEngine` facade with `WasmResult<T>` discriminated union and Zod output parsing |
| `src/lib/wasm-client.ts` | Idempotent browser singleton initializing `/wasm/eincryptor_core_bg.wasm` |
| `src/lib/wasm-server.ts` | Idempotent Node.js singleton loading `src/wasm/eincryptor_core_bg.wasm` via `readFileSync` + `initSync` |
| `src/lib/wasm-server-worker.ts` | Cloudflare Workers (`workerd`) singleton importing `eincryptor_core_bg.wasm` as a precompiled `WebAssembly.Module` (aliased by `vite.config.ts`) |
| `cloudflare.config.ts` | Typed `cf/config` Cloudflare Worker definition (`eincryptor`, `nodejs_compat`, logs + traces observability, static asset routing) |
| `vite.config.ts` | Vite 8 + `vinext` + `@cloudflare/vite-plugin` production Workers bundler config aliasing `@/lib/wasm-server` to `wasm-server-worker.ts` |
| `src/lib/morse-audio.ts` | Web Audio API sine-wave CW synthesizer and cancellable ITU playback queue |
| `src/lib/signal-dsp.ts` | Client-side Radix-2 FFT spectrogram engine, 5×7 additive Text-to-Spectrogram WAV synth, 120×80 Martin M1 SSTV generator, 24-frame & `.vtt`/`.srt` cue parser, and Web Audio DTMF synth |
| `src/lib/image-forensics.ts` | RGBA brightness/contrast/invert/channel/LSB bit-plane filters, pixel-diff heatmap engine, CRC-32 PNG evidence builder, and Official-vs-Leaked asset renderer |
| `src/lib/bgm-prefs.ts` | Volume clamping (`0..1`, default `0.35`) and safe `localStorage` persistence (`eincryptor-bgm-volume`) |
| `src/lib/prompt-guard.ts` | Unicode NFKC normalization, control/format char stripping, XML delimiter escaping, hardened system messages, JSON output validator |
| `src/lib/rate-limit.ts` | Bounded-memory fixed-window per-client rate limiter with expired-first then LRU eviction |
| `src/lib/groq-client.ts` | Typed Groq chat completions client (`llama-3.3-70b-versatile`, `response_format: { type: "json_object" }`) |
| `src/lib/safe-url.ts` | Pure Web-API strict `https://` URL validator blocking IPv4/IPv6 literals, non-443 ports, credentials, malformed DNS labels, and internal TLDs (shared across client and server) |
| `src/lib/board-validation.ts` | Anonymous Dead-Drop Board sanitization, `node:crypto` `timingSafeEqual` SHA-256 answer hashing, scoped per-endpoint rate limiting, fatal UTF-8 bounded body reader, and starter seeds |
| `src/lib/board-store.ts` | Seeded in-memory `BoardStore` for local Node.js development and Vitest |
| `src/lib/board-store-worker.ts` | Cloudflare D1 `BoardStore` (`env.DB`) using static parameterized SQL, cold-start `db.batch([...])` DDL + indexes + seeding, and atomic `UPDATE ... RETURNING` (aliased by `vite.config.ts`) |
| `src/app/api/board/route.ts` | `GET`/`POST /api/board` route handler for anonymous ARG dead-drop listing and creation |
| `src/app/api/board/[id]/verify/route.ts` | `POST /api/board/[id]/verify` route handler for constant-time SHA-256 answer verification and signal boosting |
| `src/app/api/grade/route.ts` | `POST /api/grade` route handler orchestrating Stage 1 WASM + Stage 2 Groq |
| `src/components/brand/` | `RaccoonBrandMark` (`16`/`32`/`64`/`512` PNG/SVG), `RaccoonAsciiHero`, and `RaccoonNavMonogram` (`RaccoonAsciiLogo.tsx`) |
| `src/components/layout/` | `NavigationShell`, `BinaryPulseBackdrop`, `BgmController`, `WalkthroughOverlay`, and `ObsidianCard` |
| `src/components/views/` | `OverviewView`, `CipherLabView`, `SignalLabView`, `MorseTapperView`, `VisualCodesView`, `LogicLabView`, `OsintLabView`, `ArgHubView`, `PuzzleGraderView` |
| `src/data/` | Static reference tables and curated ARG presets (`fingerspelling.ts`, `morse-reference.ts`, `runes.ts`, `logic-puzzles.ts`, `osint-cases.ts`, `famous-args.ts`, `walkthrough.ts`) |
| `src/hooks/` | `useWasmEngine`, `usePwaStatus`, `useDetectiveBgm`, and `useWalkthrough` |
| `src/types/` | Zod runtime schemas, inferred domain types (`cipher.ts`, `forensics.ts`, `board.ts`, `grader.ts`, `navigation.ts`), and ambient module declarations (`wasm.d.ts`, `cloudflare-workers.d.ts`) |
| `public/` | `manifest.json`, `sw.js`, `favicon.ico`, `icons/`, `audio/detective-noir.mp3`, `wasm/eincryptor_core_bg.wasm` |
| `tests/` | Vitest suites (`wasm.test.ts`, `wasm-forensics.test.ts`, `signal-dsp.test.ts`, `logic-puzzles.test.ts`, `osint-forensics.test.ts`, `board-api.test.ts`, `fingerspelling.test.ts`, `morse-audio.test.ts`, `bgm.test.ts`, `grade-api.test.ts`, `pwa.test.ts`, `walkthrough.test.ts`) |

---

## 3. Deterministic Rust/WASM Core (`crates/eincryptor-core`)

### 3.1 Build & Optimization
`crates/eincryptor-core/Cargo.toml` compiles with:
- `crate-type = ["cdylib", "rlib"]` (`rlib` enables native `cargo test`; `cdylib` emits the WebAssembly module).
- Release profile: `opt-level = "s"` and `lto = true` (`wasm-opt = false` in `package.metadata.wasm-pack.profile.release`).
- `scripts/build-wasm.mjs` runs `wasm-pack build crates/eincryptor-core --target web --out-dir src/wasm --release` and mirrors `eincryptor_core_bg.wasm` into `public/wasm/eincryptor_core_bg.wasm`.

### 3.2 Exported WASM Functions (`crates/eincryptor-core/src/lib.rs`)

| Export | Rust Signature | Behavior & Constraints |
| --- | --- | --- |
| `caesar_encode` | `(input: &str, shift: u8) -> Result<String, JsValue>` | Shifts ASCII `A-Z` / `a-z` forward by `shift` (`1..=25`), preserving case and non-letters. |
| `caesar_decode` | `(input: &str, shift: u8) -> Result<String, JsValue>` | Inverse Caesar shift (`26 - shift`), validated for `1..=25`. |
| `atbash_transform` | `(input: &str) -> String` | Symmetric involution (`A<->Z`, `a<->z`), preserving case and non-letters. |
| `base64_encode` | `(input: &str) -> String` | Standard RFC 4648 Base64 encoding of UTF-8 bytes. |
| `base64_decode` | `(input: &str) -> Result<String, JsValue>` | Strips all whitespace, decodes Base64, validates UTF-8. |
| `a1z26_encode` | `(input: &str) -> String` | Maps ASCII letters `A=1..Z=26`, joining letters with `-` and words with spaces. |
| `a1z26_decode` | `(input: &str) -> Result<String, JsValue>` | Splits words on `/`, `\n`, or whitespace; tokens on `-` or `,`; requires ASCII digits in `1..=26`. |
| `morse_encode` | `(input: &str) -> String` | Encodes ITU Morse (`A-Z`, `0-9`, punctuation), separating letters by `" "` and words by `" / "`. |
| `morse_decode` | `(input: &str) -> Result<String, JsValue>` | Normalizes Unicode dots/dashes and triple-space word breaks; rejects unknown sequences or delimiter-only input. |
| `braille_lookup` | `(bits: u8) -> char` | Direct 6-dot bitmask lookup (`0x00..=0x3F`, where Dot `n` = `1 << (n - 1)`). Returns `'\u{FFFD}'` for unmapped or `>= 64`. |
| `runic_encode` | `(input: &str) -> String` | Maps Latin text to Elder Futhark Unicode runes (`U+16A0..=U+16DF`), collapsing digraphs `TH` -> `ᚦ` and `NG` -> `ᛜ`. |
| `runic_decode` | `(input: &str) -> Result<String, JsValue>` | Decodes Elder Futhark runes (`ᚠ..ᛟ`, including variants `ᚻ`, `ᛋ`, `ᛝ`, `ᛇ` -> `EI`) to Latin uppercase; rejects non-runic text. |
| `vigenere_encode` | `(input: &str, key: &str) -> Result<String, JsValue>` | Polyalphabetic shift advancing key index only on ASCII letters; requires at least one ASCII A–Z letter in `key`. |
| `vigenere_decode` | `(input: &str, key: &str) -> Result<String, JsValue>` | Inverse Vigenère transform preserving case and punctuation. |
| `hex_encode` | `(input: &str) -> String` | Space-separated uppercase UTF-8 hexadecimal bytes. |
| `hex_decode` | `(input: &str) -> Result<String, JsValue>` | Tokenizes on whitespace/`:`/`-`, allows at most one leading `0x`/`0X` per token, requires even hex digits, validates UTF-8. |
| `binary_encode` | `(input: &str) -> String` | Space-separated 8-bit zero-padded binary octets of UTF-8 bytes. |
| `binary_decode` | `(input: &str) -> Result<String, JsValue>` | Accepts `'0'`, `'1'`, and whitespace; requires total bits divisible by 8 and valid UTF-8. |
| `rail_fence_encode` | `(input: &str, rails: u8) -> Result<String, JsValue>` | Zig-zag transposition across `2..=10` rails over UTF-8 `Vec<char>`. |
| `rail_fence_decode` | `(input: &str, rails: u8) -> Result<String, JsValue>` | Reconstructs zig-zag rail lengths and reads original Unicode character order (`2..=10` rails). |
| `rot47_transform` | `(input: &str) -> String` | Symmetric involution rotating printable ASCII `33..=126` (`'!'..='~'`) by 47. |
| `verify_puzzle_solvability` | `(prompt: &str, cipher: &str, answer: &str) -> Result<JsValue, JsValue>` | Serializes `SolvabilityResult` via `serde-wasm-bindgen`. |
| `zero_width_encode` | `(cover: &str, secret: &str) -> Result<String, JsValue>` | Embeds UTF-8 `secret` (`1..=256` bytes) as `U+200B`/`U+200C` bits framed by `U+200D` inside `cover`. |
| `zero_width_decode` | `(text: &str) -> Result<String, JsValue>` | Extracts framed (or unframed) zero-width bitstreams and decodes valid UTF-8. |
| `inspect_file_metadata` | `(bytes: &[u8]) -> Result<JsValue, JsValue>` | Bounded PNG (`IHDR`, `tEXt`, `iTXt`, `tIME`, post-`IEND` trailing bytes), JPEG (`SOF`, `COM`, `APP1`, post-`EOI`), and HTML/text (`<!-- comments -->`, `<meta>`, zero-width) forensic inspector (`MAX_CHUNKS=4096`, `MAX_ENTRIES=256`, `MAX_WARNINGS=64`). |
| `dtmf_frequencies` | `(symbol: &str) -> Result<JsValue, JsValue>` | Maps `0-9`, `*`, `#`, `A-D` to ITU-T Q.23 `{ symbol, low_hz, high_hz }`. |
| `dtmf_decode_pairs` | `(pairs_csv: &str) -> Result<String, JsValue>` | Tokenizes `low:high` / `low+high` pairs (with `±25 Hz` tolerance, rejecting unary signs) into DTMF symbols. |
| `verify_nonogram` | `(grid_json, row_clues_json, col_clues_json) -> Result<JsValue, JsValue>` | Verifies `1..=15` rectangular Nonogram grids against row/column run-length clues (`MAX_JSON_BYTES=64 KB`). |
| `verify_sudoku` | `(grid_json: &str, box_rows: u8, box_cols: u8) -> Result<JsValue, JsValue>` | Validates `4×4` (`2×2`), `6×6` (`2×3`), and `9×9` (`3×3`) Sudoku constraints and reports exact conflict coordinates. |
| `check_sliding_puzzle` | `(tiles_json: &str, size: u8) -> Result<JsValue, JsValue>` | Computes inversion count, blank row from bottom, odd/even width solvability parity, and solved status (`size` `2..=5`). |
| `evaluate_state_machine` | `(transitions_json, start, accept, inputs_json) -> Result<JsValue, JsValue>` | Steps a deterministic FSM (`<= 256` transitions, `<= 64` inputs) returning `{ accepted, final_state, trace, halted_at }`. |

### 3.3 Solvability Engine (`crates/eincryptor-core/src/solvability.rs`)
1. **Candidate Extraction**: Extracts candidate ciphertexts from `prompt`: full trimmed prompt, each line, substrings after every `:` delimiter, `"..."` / `` `...` `` spans, and `'...'` spans while skipping intra-word apostrophes in contractions.
2. **Cipher Execution**: Supports explicit `caesar`, `atbash`, `base64`, `a1z26`, `morse`, `braille`, `runic`, `hex`, `binary`, `rot47`, `railfence` (`2..=10` rails), and `auto` (ordered: `runic -> binary -> hex -> base64 -> morse -> a1z26 -> braille -> atbash -> caesar -> rot47 -> railfence`).
3. **False-Positive Protection**:
   - `caesar` and `atbash` require at least one ASCII alphabetic character and `decoded != candidate`.
   - `rot47` requires strict normalized equality (`normalize(&decoded) == norm_answer`) so punctuation-mapped ASCII symbols never vanish under loose normalization.
   - `railfence` skips already-matching plaintexts (`answers_match(candidate, expected)`) and requires actual alphanumeric character reordering (`compact_decoded != compact_candidate`).
   - Loose comparison preserves non-ASCII codepoints (`!ch.is_ascii()`).

### 3.4 TypeScript Boundary Discipline (`src/lib/wasm-shared.ts`)
JavaScript `number` arguments crossing into Rust `u8` WASM parameters truncate modulo 256. To prevent silent aliasing:
- `caesarEncode` / `caesarDecode` enforce `Number.isInteger(shift) && shift >= 1 && shift <= 25`.
- `brailleLookup` enforces `Number.isInteger(bits) && bits >= 0 && bits <= 63`, returning `"\uFFFD"` otherwise.
- `railFenceEncode` / `railFenceDecode` enforce `Number.isInteger(rails) && rails >= 2 && rails <= 10`.
- `verifySudoku` enforces valid `(boxRows, boxCols)` pairs (`2×2`, `2×3`, `3×3`) and exact `size × size` dimensions; `checkSlidingPuzzle` enforces integer `size` (`2..=5`) and `size²` tile count; `verifyNonogram`, `evaluateStateMachine`, `zeroWidthEncode/Decode`, `dtmfFrequencies/DecodePairs`, and `inspectFileMetadata` enforce pre-WASM UTF-8 byte/count/dimension caps (`16 MB` max file upload, `64 KB` max text/JSON payloads).
- `verifyPuzzleSolvability` and all new JSON/structured WASM exports parse outputs through Zod schemas (`SolvabilityResultSchema` and `src/types/forensics.ts`).

---

## 4. Audio Subsystems (Morse CW Synth & Detective Noir BGM)

### 4.1 Web Audio Morse Synthesizer (`src/lib/morse-audio.ts`)
- Pure sine wave (`OscillatorNode.type = "sine"`), default `650 Hz` (UI range `400–900 Hz`, synth bounds `300–1200 Hz`), shaped with exponential `GainNode` ramps (`8 ms` attack, `10 ms` release).
- `MorseTapperView.tsx`: `<= 180 ms` (`MORSE_DASH_THRESHOLD_MS`) emits `.`; `> 180 ms` emits `-`; `650 ms` idle silence (`MORSE_LETTER_GAP_MS`) commits the pending symbol via atomic `MorseBufferState`.
- Playback queue enforces ITU spacing (`1` intra-character, `3` inter-letter, `7` inter-word) and tracks all scheduled `{ osc, gain }` pairs for immediate cancellation on `stopQueue()`, `setMuted(true)`, or `dispose()`.

### 4.2 Detective Noir BGM (`src/lib/bgm-prefs.ts`, `src/hooks/useDetectiveBgm.ts`, `src/components/layout/BgmController.tsx`)
- Asset: `public/audio/detective-noir.mp3` (*"Night on the Docks - Sax"* by Kevin MacLeod, `incompetech.com`, CC BY 4.0). Intentionally excluded from Service Worker `PRECACHE_URLS` and bypassed in `public/sw.js` so HTTP 206 range requests stream cleanly on demand.
- `useDetectiveBgm` guards `typeof Audio === "undefined"`, creates `new Audio()` before assigning `preload = "none"`, `loop = true`, `volume`, and `src`, recovers from load errors via `audio.load()`, ignores `AbortError`, and cleans up with `removeAttribute("src"); audio.load()` on unmount.
- `BgmController` renders a header Play/Pause toggle and volume popover (`fixed inset-x-4 top-16` on narrow mobile screens, anchored `sm:absolute sm:right-0 sm:w-64` on `>= 640px`), restores focus to the trigger on `Escape`, auto-unmutes when pressing Play at `0%`, and persists clamped `[0, 1]` volume in `localStorage` (`eincryptor-bgm-volume`, default `0.35`).

---

## 5. Visual Codes & Ambient UI

- **6-Dot Braille Pad (`VisualCodesView.tsx`)**: Computes the 6-bit mask (`0x00..=0x3F`) and resolves Grade 1 characters live via Rust/WASM `brailleLookup`.
- **ASL / FSL Fingerspelling (`src/data/fingerspelling.ts`, `HandGlyph.tsx`)**: 26-letter ASL and 28-glyph FSL (including NFC-normalized `Ñ` and greedy `NG` digraph matching) rendered as monochrome geometric SVGs.
- **Vertical Matrix Binary Backdrop (`BinaryPulseBackdrop.tsx`, `src/app/globals.css`)**: 13 fixed `pointer-events-none` vertical binary columns (`MATRIX_COLUMNS`) animated via dual GPU-composited CSS keyframes (`matrixFall` `translate3d` drift + `matrixBreathe` `opacity: 0.025 <-> 0.17`) behind a vertical fade mask, freezing statically at `opacity: 0.05` under `@media (prefers-reduced-motion: reduce)`.
- **Signals Lab (`SignalLabView.tsx`, `src/lib/signal-dsp.ts`)**: Unifies `MorseTapperView` alongside an interactive **Spectrogram & Frame Scrubber** (Radix-2 FFT waterfall, 1.2–5.2 kHz additive text-to-spectrogram `.WAV` synthesizer, bounded 5–8 MB audio uploads, 24-frame clue reel with single-frame flash on Frame #14, and `.vtt`/`.srt` cue parser flagging `<= 250 ms` cues), **Martin M1 SSTV & Numbers Station Radio** (120×80 progressive scanline canvas + Caesar shift + cancellable Web Audio chirp preview), and **DTMF Keyer** (4×4 ITU-T Q.23 pad + WASM pair decoder).
- **Logic Lab (`LogicLabView.tsx`, `src/data/logic-puzzles.ts`)**: Interactive 5×5 & 7×7 Nonograms (sticky row clues, tap/right-click marking), 4×4 & 6×6 Coordinate Sudoku locks (mathematically unique solutions, roving keyboard focus), 3×3 Sliding Tile puzzles (legal-move shuffles, atomic state updates), and 5-state Deterministic Finite Automata (SVG self-loops & trace) verified via Rust/WASM, paired with deterministic TypeScript 6-shard Fragment Swap challenges and Sequence Coordinate Locks (`verifySequenceLock`).
- **OSINT & Forensics Lab (`OsintLabView.tsx`, `src/lib/image-forensics.ts`, `src/data/osint-cases.ts`)**: 16 MB file dropzone + built-in CRC-32 forensic PNG (with `tEXt` + trailing bytes after `IEND`) and archived HTML trail inspector wired to Rust/WASM `inspectFileMetadata` + Zero-Width Unicode Stego Studio; client-side RGBA Brightness/Contrast/Invert/Channel/LSB bit-plane & Official-vs-Leaked pixel-diff heatmap canvas; and an in-memory Virtual Desktop Hunt (`/briefcase`, `/logs`, `/archives`, `/drafts`, hidden `.case_manifest`, traversal-safe `ls`/`cat`/`grep`/`strings`/`find`/`cd` shell, and verifiable breadcrumb objectives).
- **ARG Hub (`ArgHubView.tsx`, `src/data/famous-args.ts`, `/api/board`, `/api/board/[id]/verify`)**: Combines a curated 10-entry **Famous ARGs Archive** (with status/search filters, canonical `https://` trailhead links, and direct **Practice in Lab** deep links) with a live **Anonymous Dead-Drop Board** persisted in Cloudflare D1 (`eincryptor-board`). Creators post anonymously without accounts, optional secret answers are hashed server-side with domain-separated SHA-256 and verified via constant-time `timingSafeEqual` without ever exposing `answer_hash`, and all inputs pass strict HTTPS URL validation, prompt-guard scope checks, and per-endpoint rate limits.
- **Interactive Area-by-Area Tutorial (`src/data/walkthrough.ts`, `src/hooks/useWalkthrough.ts`, `src/components/layout/WalkthroughOverlay.tsx`)**: 11-step non-modal guided tour covering all 8 tabs (`overview`, `cipher-lab`, `signal-lab`, `visual-codes`, `logic-lab`, `osint-lab`, `arg-hub`, `ai-grader`) with an individual-area jump rail (`<nav>`), per-step `tried`/`skipped`/`pending` persistence (`eincryptor-walkthrough-progress`), a hands-on **Try This Area** challenge drawer with deterministic verification and minimize-to-pill mode, explicit **Skip Step** / **Skip Tour** buttons, scoped keyboard navigation, and full WCAG ARIA semantics.

---

## 6. Hybrid AI Puzzle Grader & Prompt Guard (`/api/grade`)

1. **Media Type Gate**: Enforces `Content-Type: application/json` (HTTP `415` otherwise).
2. **Rate Limiter (`src/lib/rate-limit.ts`)**: Per-client fixed window (`20` requests / `60,000 ms`), capped at `1,000` keys with expired-first then LRU eviction and `64`-char client key truncation.
3. **Bounded Stream Reader**: Checks `Content-Length` upfront and aborts `request.body.getReader()` past `8,192` bytes (HTTP `413`).
4. **Schema Validation (`src/types/grader.ts`)**: Enforces `prompt` (`1..1500` chars), `answer` (`1..200` chars), and `cipher` (`CipherIdSchema`).
5. **Stage 1 — Rust/WASM Proof**: Calls `getServerEngine().verifyPuzzleSolvability(...)` first.
6. **Layer 1 Prompt Guard (`src/lib/prompt-guard.ts`)**: Normalizes with `NFKC` and strips `[\p{Cf}\p{Cc}]` (preserving `\t`/`\n`) before checking injection/off-topic patterns.
7. **Stage 2 — Guarded Llama 3.3 (`src/lib/groq-client.ts`)**: Wraps sanitized `<`/`>`-escaped input in `<puzzle_submission>...</puzzle_submission>` and trusted WASM proof in `<deterministic_proof>...</deterministic_proof>`, calling `llama-3.3-70b-versatile` (`temperature: 0.2`, `max_tokens: 512`, `response_format: { type: "json_object" }`, 15s timeout). Returns HTTP `503` alongside Stage 1 proof when `GROQ_API_KEY` is unset.
8. **Layer 3 Output Validator (`validateGroqVerdictJson`)**: Enforces strict `in_scope` discriminated union, exact out-of-scope refusal shape, clamped `0..100` score, valid difficulty tier, and exactly `3` non-empty hints.

---

## 7. Brand Assets & Offline PWA

- **Icons**: Transparent RGBA PNGs (`16`, `32`, `64`, `192`, `512`), maskable `512×512` (`icon-maskable-512.png`), `180×180` Apple touch icon, dual-entry `public/favicon.ico`, and scalable SVGs (`icon.svg`, `icon-maskable.svg`).
- **`RaccoonBrandMark`**: Renders `16`, `32`, `64`, or `512` px variants via `next/image` (`unoptimized`), `aspect-square`, and class-based dark mode (`@custom-variant dark (&:where(.dark, .dark *));`).
- **Service Worker (`public/sw.js`, cache `eincryptor-shell-v4`)**:
  - **Production-only registration (`src/hooks/usePwaStatus.ts`)**: Registers `/sw.js` exclusively when `process.env.NODE_ENV === "production"`; in non-production environments, automatically unregisters stale registrations and deletes `eincryptor-shell-*` caches to prevent dev-mode chunk hydration mismatches.
  - `install`: Precaches `PRECACHE_URLS` (`/`, `/favicon.ico`, `/manifest.json`, `/wasm/eincryptor_core_bg.wasm`, and the 8 core `/icons/*` PNG/SVG assets), plus content-hashed `/_next/static/` and `/assets/` JS chunks, CSS bundles, WASM modules, and `.woff2` fonts discovered from `/` HTML/CSS (stripping RSC escapes and query strings, matching both Next.js hex hashes and Vite/Rolldown 8-char base64url hashes while excluding `/_next/static/development/` and unhashed dev chunks).
  - `activate`: Deletes obsolete cache versions (such as `eincryptor-shell-v3`) and claims clients.
  - `message`: Accepts `CACHE_ASSETS` lists from `usePwaStatus` (validating same-origin URLs and hashed filenames).
  - `fetch`: Bypasses non-GET requests, cross-origin URLs, `/api/*`, and `/audio/*`; serves precached and hashed static assets cache-first (`{ ignoreSearch: true }`, stored by normalized pathname) and navigations network-first with cached fallback, guarding writes with `status === 200 && type === "basic"` inside `event.waitUntil`.

---

## 8. Cloudflare Workers Deployment (`vinext` + `cf`)

Eincryptor builds for Cloudflare Workers (`https://eincryptor.phtmn.workers.dev`) using `vinext`, Vite 8, `@cloudflare/vite-plugin`, and `cf`:
- **`cloudflare.config.ts`**: Configures Worker `eincryptor` with `compatibilityDate: "2026-12-28"`, `compatibilityFlags: ["nodejs_compat"]`, full observability (`observability.enabled: true` and `observability.traces.enabled: true`), Cloudflare D1 binding `DB` (`eincryptor-board`), and `assets.runWorkerFirst` exclusions for `/_next/static/*`, `/*/_next/static/*`, `/assets/*`, `/icons/*`, `/audio/*`, `/wasm/*`, `/favicon.ico`, `/manifest.json`, and `/sw.js` so static assets serve directly from Cloudflare's edge with zero Worker CPU overhead.
- **Precompiled WASM & D1 Worker Aliases**: Because Cloudflare Workers disallows runtime `WebAssembly.compile` from dynamic buffers and has no local filesystem, `vite.config.ts` aliases `@/lib/wasm-server` to `src/lib/wasm-server-worker.ts` (static `"wasm"` module part initialized via `initSync`) and aliases `@/lib/board-store` to `src/lib/board-store-worker.ts` (Cloudflare D1 `env.DB` store via `cloudflare:workers`).
- **Secrets**: `GROQ_API_KEY` is configured as an encrypted Worker Secret in the Cloudflare Dashboard and automatically exposed on `process.env.GROQ_API_KEY` via `nodejs_compat`.

---

## 9. Verification & Quality Gates

Automated checks enforce strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), ESLint (`next/core-web-vitals`, `next/typescript`), and the Rust/Vitest suites below; zero inline comments in source files is enforced during pstack code reviews:

| Suite | Command | Coverage |
| --- | --- | --- |
| Rust Unit Tests | `npm run test:rust` | 44 tests across all 11 codecs, Braille, Solvability, Stego/Metadata, DTMF, and Logic Verifiers |
| WASM Core Bridge | `npm test` (`tests/wasm.test.ts`) | 9 tests including `u8` shift/rail/Braille guards, Runic keypad parity, and solvability |
| WASM Forensics & Logic | `npm test` (`tests/wasm-forensics.test.ts`) | 10 tests covering zero-width stego, PNG/JPEG/HTML inspection, DTMF, Nonogram/Sudoku/Sliding/FSM & adversarial caps |
| Signals & DSP | `npm test` (`tests/signal-dsp.test.ts`) | 11 tests covering FFT spectrogram band energy, RIFF/WAVE headers, SSTV, `.vtt`/`.srt` flash cues, and `NaN`/cap hardening |
| Logic Presets | `npm test` (`tests/logic-puzzles.test.ts`) | 5 tests verifying every Nonogram, unique Sudoku, Sliding parity, and DFA preset against Rust/WASM plus deterministic Fragment Swap and Sequence Lock checks |
| OSINT & Forensics | `npm test` (`tests/osint-forensics.test.ts`) | 6 tests verifying sample CRC-32 PNG & HTML evidence via Rust/WASM, pixel filters/diff, and virtual FS traversal safety |
| ARG Hub & D1 Board | `npm test` (`tests/board-api.test.ts`) | 11 tests covering Famous ARGs URLs, anonymous POST/GET/verify/signal flows, mock-D1 worker store (`batch`, `UPDATE ... RETURNING`, `ESCAPE '\'`), and OWASP/SSRF/rate-limit regressions |
| Visual & Morse Data | `npm test` (`tests/fingerspelling.test.ts`) | 3 tests verifying ASL/FSL counts, `NG` digraph, NFD `Ñ`, and Braille/Morse WASM parity |
| Web Audio Synth | `npm test` (`tests/morse-audio.test.ts`) | 2 tests verifying ITU 7-unit word gaps and immediate oscillator cancellation |
| Detective BGM | `npm test` (`tests/bgm.test.ts`) | 3 tests verifying volume clamping, blank/throwing `localStorage`, and MP3 ID3/sync header |
| Grader & Prompt Guard | `npm test` (`tests/grade-api.test.ts`) | 9 tests covering 415/413/400/503, streaming abort, smuggling, rate-limit cap, Groq JSON validation |
| PWA & Service Worker | `npm test` (`tests/pwa.test.ts`) | 3 tests verifying PNG IHDR/IDAT alpha transparency, `favicon.ico`, and Node `vm` SW v4 lifecycle/offline flows |
| Matrix & Walkthrough | `npm test` (`tests/walkthrough.test.ts`) | 6 tests verifying Matrix binary columns, full 8-tab coverage, Try-It challenges, pure progress transitions, raw `__proto__` filtering, and `localStorage` resilience |
