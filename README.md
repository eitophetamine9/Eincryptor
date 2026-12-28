# Eincryptor

```text
        .-----------.
        |  _______  |
        | |=======| |
     ___|_|_______|_|___
    '---.___________,---'
       / /\       /\ \
      | /  \_____/  \ |
      ||  .-------.  ||
      || ( [o]_[o] ) ||
     ==\  \   v   /  /==
     ===\  '-----'  /===
         \  \===/  /
          '-.___.-'
```

**Eincryptor** is a mobile-first Progressive Web App (PWA) for learning ARG ciphers, tactile Morse code, 6-dot Braille, and ASL/FSL fingerspelling, paired with a hybrid deterministic Rust/WASM + guarded Llama 3.3 AI puzzle grader.

## Capabilities

- **Zero-Hallucination Rust/WASM Core (`crates/eincryptor-core`)**: Compiles via `wasm-pack --target web` into `src/wasm/` and `public/wasm/eincryptor_core_bg.wasm`. All cryptographic encoding, decoding, Braille bitmask resolution, and puzzle solvability verification execute deterministically in Rust/WASM—never in JavaScript or an LLM.
  - Caesar (`caesar_encode` / `caesar_decode`, shifts 1–25 + 25-shift brute-force sweep)
  - Atbash (`atbash_transform`)
  - Base64 (`base64_encode` / `base64_decode`)
  - A1Z26 (`a1z26_encode` / `a1z26_decode`)
  - International Morse (`morse_encode` / `morse_decode`)
  - 6-Dot Braille (`braille_lookup(bits: u8) -> char`)
  - Deterministic Puzzle Solvability (`verify_puzzle_solvability(prompt, cipher, answer)`)
- **Luxury Obsidian Bento UI**: Monochrome `#000000` / `#0a0a0a` / `#111111` surfaces, `1px` `rgba(255,255,255,0.08)` borders, tight-tracked `Inter` + `JetBrains Mono`, stark `#ffffff` pill CTAs, `#4ade80` emerald reserved strictly for valid/pass status badges, GPU-accelerated scroll/screen transitions respecting `prefers-reduced-motion`, desktop floating top pill nav, and mobile floating bottom pill nav.
- **Web Audio Morse Tapper**: Touch, pointer, and keyboard keyer with a 180 ms dot/dash hold threshold, 650 Hz sine-wave synthesis (`400–900 Hz` tunable), cancellable playback queue with ITU 7-unit word gaps, real-time Rust/WASM decoding, and an interactive quick-reference sheet.
- **Visual Codes**: Interactive 2×3 6-dot Braille pad + word builder wired to Rust/WASM, and an ASL / FSL (Filipino Sign Language, including `Ñ` and `NG`) fingerspelling reference with SVG handshape diagrams and interactive word speller.
- **Hybrid AI Puzzle Grader (`/api/grade`)**: Runs Rust/WASM `verify_puzzle_solvability` first, then calls **Llama 3.3 70B Instruct** via Groq (`llama-3.3-70b-versatile`) in strict JSON mode solely for **Clue Fairness / Moon Logic (0–100)**, **Difficulty Tier**, and **3 progressive hints**, protected by a 3-layer cryptography-only prompt guard.
- **Offline PWA**: Web manifest (`public/manifest.json`), monochrome PNG/SVG icons, and Service Worker (`public/sw.js`) precaching the app shell, Next.js static chunks/fonts, and `eincryptor_core_bg.wasm` for offline cipher decoding.

## Prerequisites

- Node.js 22+ and npm
- Rust toolchain with `wasm32-unknown-unknown` target (`rustup target add wasm32-unknown-unknown`)
- `wasm-pack` (`>= 0.15`)
- Optional for Stage 2 AI grading: a Groq API key (`GROQ_API_KEY`)

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Set `GROQ_API_KEY` in `.env.local`. Without `GROQ_API_KEY`, Stage 1 deterministic Rust/WASM solvability and all offline cipher/Morse/Visual tools still run locally, while `/api/grade` returns HTTP `503` alongside the Stage 1 WASM proof.
3. Build the Rust/WASM crate (only needed when editing `crates/eincryptor-core`; prebuilt bindings are included in `src/wasm/` and `public/wasm/`):
   ```bash
   npm run build:wasm
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run build:wasm` | Compile `crates/eincryptor-core` via `wasm-pack --target web` into `src/wasm/` and copy binary to `public/wasm/` |
| `npm run build` | Build production Next.js bundle |
| `npm run start` | Run production Next.js server |
| `npm run test:rust` | Run Rust unit tests (`cargo test`) |
| `npm test` | Run Vitest unit, API, guardrail, audio, and Service Worker suites |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across workspace |
| `npm run test:all` | Run Rust tests, TypeScript check, and Vitest |

## Repository & Review Workflow

- **Branches**: Only `main` and `dev` exist. All work commits to `dev` using Conventional Commits and promotes to `main` exclusively via Pull Requests (`dev -> main`).
- **Code Review**: Every PR runs a **pstack** adversarial review (`interrogate`, `no-comments`, `typescript-best-practices`, and OWASP checks), resolving all verified findings on `dev` before merge.
- **Additional Docs**: See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) and [SECURITY.md](./SECURITY.md).
