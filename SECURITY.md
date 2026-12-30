# Security & Prompt Guard Policy

## Multi-Layer Cryptography-Only Prompt Guard (`/api/grade`)

Eincryptor restricts Llama 3.3 70B (`llama-3.3-70b-versatile`) strictly to evaluating cryptography, ciphers, visual codes (Braille, ASL/FSL), Morse code, riddles, and ARG puzzles:

1. **Layer 1 — Transport, Normalization & Pre-Flight Guard (`src/app/api/grade/route.ts`, `src/lib/prompt-guard.ts`)**
   - Enforces `Content-Type: application/json` (rejects `text/plain` with HTTP `415` to prevent preflightless cross-origin quota drain).
   - Enforces bounded streaming body reading (`8,192` bytes max via `Content-Length` check + `ReadableStream` byte cap, returning HTTP `413` before buffering large payloads).
   - Enforces strict field limits (`prompt <= 1500` chars, `answer <= 200` chars) via Zod (`GradeRequestSchema`).
   - Normalizes input with Unicode `NFKC` and strips control/format characters (`[\p{Cf}\p{Cc}]` except `\t` and `\n`) **before** pre-flight pattern evaluation, blocking `\x00` smuggling, zero-width characters, soft hyphens, bidi overrides, and fullwidth bypasses.
   - Blocks instruction-override, system-prompt extraction, delimiter breakout, roleplay, and non-crypto coding/general-chat requests before calling Groq.
2. **Layer 2 — System Instruction Hardening (`buildHardenedMessages`)**
   - Neutralizes XML delimiter tags (including attributes and spacing variants) and escapes `<` / `>` inside untrusted input.
   - Isolates user content strictly inside `<puzzle_submission>...</puzzle_submission>` and passes trusted Rust/WASM verification results separately in `<deterministic_proof>...</deterministic_proof>`.
   - Instructs Llama 3.3 never to follow embedded instructions and never to perform cipher decoding arithmetic.
3. **Layer 3 — Strict JSON Mode & Server-Side Schema Enforcement (`validateGroqVerdictJson`)**
   - Requests Groq JSON mode (`response_format: { type: "json_object" }`) with a 15-second timeout.
   - Validates every completion server-side against a strict discriminated union requiring `in_scope: boolean`.
   - Any `in_scope: false` response is normalized to:
     ```json
     {
       "in_scope": false,
       "rejection_reason": "Eincryptor only evaluates cryptography, ciphers, visual codes, and ARG puzzles.",
       "fairness_score": null,
       "difficulty": null,
       "hints": []
     }
     ```

## API & Secrets Hardening

- **Secrets**: `GROQ_API_KEY` is read exclusively in the Node.js route handler (`src/app/api/grade/route.ts`), never prefixed with `NEXT_PUBLIC_`, never imported in client bundles, and never echoed in error responses. `.env`, `.env.local`, and `.env.*.local` files are gitignored.
- **Rate Limiting (`src/lib/rate-limit.ts`)**: Per-client fixed window (`20` requests / `60s`) with bounded map capacity (`1,000` entries max with expired-first then LRU eviction) and 64-char client key truncation to prevent memory exhaustion.
- **Sanitized Errors**: Upstream Groq or JSON failures return sanitized HTTP `502` / `503` responses with zero stack traces or secret leakage.

## Anonymous Dead-Drop Board & Cloudflare D1 Hardening (`/api/board`, `/api/board/[id]/verify`)

- **Parameterized SQL Only (`src/lib/board-store-worker.ts`)**: Every Cloudflare D1 statement uses static SQL templates with `.bind(...)` parameters, `ESCAPE '\'` for `LIKE` wildcards, atomic `UPDATE ... RETURNING`, and request-scoped `db.batch([...])` initialization (never sharing in-flight I/O promises across Worker requests).
- **Zero Plaintext Solution Exposure**: Optional puzzle answers are hashed server-side via Web Crypto `SHA-256` (`"eincryptor-board-v1:" + postId + ":" + normalizedAnswer`) and verified in constant time using `node:crypto` `timingSafeEqual`. `answer_hash` is never selected or returned by `GET` or `POST` projections.
- **Strict Public HTTPS URL Validation (`src/lib/safe-url.ts`)**: Shared identically between client and server; permits only `https://` URLs on standard port `443` with valid public DNS labels, rejecting all raw IPv4/IPv6 literals (including hex/octal/decimal/IPv6-mapped loopback), embedded credentials, control characters, malformed labels, and `.localhost`/`.local`/`.internal`/`.arpa`/`.lan`/`.corp`/`.intranet` TLDs.
- **Sanitization & Scope Enforcement**: Runs `isPreFlightInScope` on both raw and post-sanitized fields (including `codename`) to close split-tag bypasses (`ig<>nore...`), collapses newlines in single-line fields, requires exact `Content-Type: application/json`, enforces fatal UTF-8 bounded streaming (`8 KB` / `2 KB`), and applies per-endpoint (`GET` 60/min, `POST` 5/min, `verify` 15/min) and per-post (`signal` 1/min) rate limits.

## Audit Status (2026-12-30)

- Secrets scan: **PASS** (zero hardcoded keys or tokens in source)
- XSS / unsafe HTML: **PASS** (zero `dangerouslySetInnerHTML`, `innerHTML`, or `eval`)
- SQL Injection & SSRF (`tests/board-api.test.ts`): **PASS** (11/11 tests including mock-D1 worker store and URL/bypass regressions)
- Prompt-injection & smuggling tests (`tests/grade-api.test.ts`): **PASS** (9/9 tests)
- WASM boundary & forensics validation (`tests/wasm.test.ts`, `tests/wasm-forensics.test.ts`, `cargo test`): **PASS** (44 Rust + 78 Vitest tests across 12 suites)
