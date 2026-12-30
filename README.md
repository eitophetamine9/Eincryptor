<div align="center">
  <img src="./public/icons/icon-512.png" alt="Eincryptor top-hat raccoon icon" width="144" height="144" />
  <h1>Eincryptor</h1>
  <p>
    <strong>A pocket-sized puzzle &amp; cryptography workbench for ARG players, learners, and puzzle creators.</strong>
  </p>
  <p>
    <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15" /></a>
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-0a0a0a?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" /></a>
    <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.8-0a0a0a?style=flat-square&logo=typescript&logoColor=3178C6" alt="TypeScript 5.8" /></a>
    <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-v4-0a0a0a?style=flat-square&logo=tailwindcss&logoColor=38BDF8" alt="Tailwind CSS v4" /></a>
    <a href="https://www.framer.com/motion/"><img src="https://img.shields.io/badge/Framer_Motion-12-0a0a0a?style=flat-square&logo=framer&logoColor=white" alt="Framer Motion" /></a>
    <a href="https://www.rust-lang.org/"><img src="https://img.shields.io/badge/Rust-WASM-0a0a0a?style=flat-square&logo=rust&logoColor=DEA584" alt="Rust" /></a>
    <a href="https://webassembly.org/"><img src="https://img.shields.io/badge/WebAssembly-wasm--pack-0a0a0a?style=flat-square&logo=webassembly&logoColor=654FF0" alt="WebAssembly" /></a>
    <a href="https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API"><img src="https://img.shields.io/badge/Web_Audio-CW_Synth-0a0a0a?style=flat-square&logo=audiomack&logoColor=4ade80" alt="Web Audio API" /></a>
    <a href="https://console.groq.com/docs/models"><img src="https://img.shields.io/badge/Groq-Llama_3.3_70B-0a0a0a?style=flat-square&logo=meta&logoColor=white" alt="Groq Llama 3.3 70B" /></a>
    <a href="https://zod.dev/"><img src="https://img.shields.io/badge/Zod-Schema_Validation-0a0a0a?style=flat-square&logo=zod&logoColor=3E67B1" alt="Zod" /></a>
    <a href="https://vitest.dev/"><img src="https://img.shields.io/badge/Vitest-Tested-0a0a0a?style=flat-square&logo=vitest&logoColor=6E9F18" alt="Vitest" /></a>
    <a href="https://workers.cloudflare.com/"><img src="https://img.shields.io/badge/Cloudflare_Workers-vinext-0a0a0a?style=flat-square&logo=cloudflare&logoColor=F38020" alt="Cloudflare Workers" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-4ade80?style=flat-square&labelColor=0a0a0a" alt="MIT License" /></a>
  </p>
  <p>
    <a href="https://eincryptor.phtmn.workers.dev"><strong>Live App: eincryptor.phtmn.workers.dev</strong></a>
  </p>
</div>

---

## What is Eincryptor?

**Eincryptor** is a fast, mobile-first web app (installable as an offline app on your phone or computer) built to help anyone learn and solve Alternate Reality Game (ARG) codes and design fair puzzles of their own.

Instead of asking an AI to guess cipher letters (which AIs frequently get wrong), Eincryptor runs all real encoding and decoding locally inside a tiny compiled **Rust/WebAssembly** engine right in your browser—so every answer is 100% exact and works even without an internet connection.

## What You Can Do

- **Cipher Lab (11 Deterministic Codecs)** — Encode or decode classic ARG ciphers locally: **Caesar** (shifts 1–25 + one-click "All 25 Shifts" sweep), **Elder Futhark Runic** (with a 24-rune keypad), **Vigenère** (custom keyword), **Atbash**, **Base64**, **A1Z26**, **Morse Code**, **Hexadecimal**, **8-Bit Binary**, **Rail Fence** (2–10 rails), and **ROT47**.
- **Signals Lab (Morse, Spectrograms, SSTV, Frames & DTMF)** —
  - **Morse CW Keyer**: Tap out dots and dashes with touch, mouse, or spacebar (`<= 180 ms` dot, `> 180 ms` dash) with 650 Hz sine audio and an interactive A–Z / 0–9 cheat sheet.
  - **Spectrogram & Audio Glyph Studio**: Synthesize secret phrases into downloadable `.WAV` audio whose frequencies spell hidden letters on a live Radix-2 FFT waterfall canvas, upload `.wav`/`.mp3`/`.ogg` clips for inspection, or scrub a 24-frame reel & `.vtt`/`.srt` subtitles for single-frame flashes.
  - **SSTV & Numbers Station Radio**: Progressive Martin M1 scanline receiver with Caesar shift, RF noise controls, cancellable Web Audio chirp preview, and shortwave broadcast presets.
  - **DTMF Phone Keyer**: Tactile 4×4 ITU-T Q.23 dual-tone keypad and frequency-pair decoder powered by Rust/WASM.
- **Visual Codes** —
  - **6-Dot Braille Pad**: Tap raised dots to see which letter they form and build whole Braille words.
  - **ASL & FSL Fingerspelling**: Switch between **American Sign Language (ASL)** and **Filipino Sign Language (FSL, including `Ñ` and `NG`)**, inspect hand-position diagrams, and type any word to spell it visually.
- **Logic Lab (Grids, Tiles & State Machines)** —
  - **Nonogram Grids (`5×5` & `7×7`)** and **Coordinate Sudoku Locks (`4×4` & `6×6`)** verified in Rust/WASM that reveal vault PINs and coordinates on solve.
  - **Sliding Tile Puzzles (`3×3`)** with live Rust/WASM solvability/inversion parity checks, plus **6-Shard Fragment Swap** puzzles.
  - **Multi-Step State Machine Gates & Sequence Locks** with an interactive 5-state DFA diagram, transition trace, and coordinate dials.
- **OSINT & Forensics Lab (Digital & Web Sleuthing)** —
  - **Metadata & History Trails**: Drop any PNG, JPEG, HTML, or text file (or load built-in ARG evidence) to inspect PNG chunks & trailing bytes after `IEND`, JPEG EXIF/COM strings, HTML comments, edit-history diffs, and hidden zero-width Unicode watermarks in Rust/WASM.
  - **Visual Contrast, Channel & Diff Lab**: Adjust brightness, contrast, invert, and R/G/B/Alpha/LSB bit-planes to reveal dark-on-dark clues, or compare "Official vs Leaked" assets with a pixel-diff heatmap.
  - **Virtual Desktop / Shared-File Hunt**: Explore mock folders (`/briefcase`, `/logs`, `/archives`, `/drafts`, hidden dotfiles) using an interactive forensic shell (`ls`, `cat`, `grep`, `strings`, `find`, `cd`) and verify discovered key phrases.
- **AI Puzzle Grader** — Paste a puzzle you wrote along with its expected answer:
  1. First, the local Rust engine mathematically checks whether your cipher actually decodes to your answer.
  2. Next, a cryptography-focused AI reviewer (**Llama 3.3 70B via Groq**) grades how fair your clues are (0–100), rates the difficulty, and writes **3 progressive hints** you can reveal one by one.
- **ARG Hub (Famous ARGs & Anonymous Dead-Drop Board)** —
  - **Famous ARGs Archive**: Jump straight into 10 iconic playable & archived ARGs (*Notpron*, *Cicada 3301*, *Game Detectives Academy*, *MIT Mystery Hunt*, *Local 58*, *Marble Hornets*, *Welcome Home*, *I Love Bees*, *Kryptos*, *r/ARG*) with difficulty/status filters and one-click **Practice in Lab** buttons.
  - **Anonymous Dead-Drop Board**: Post your own ARG trailhead anonymously (backed by **Cloudflare D1** in production, zero account/PII required), attach an optional SHA-256 hashed answer so players can verify solutions without spoilers, and boost signals.
- **Interactive Area-by-Area Tutorial** — Opens automatically on your first visit (or click **Tour** anytime) with an individual-area jump rail across all 11 areas, hands-on **Try This Area** micro-challenges with live verification and a minimize-to-pill mode, plus explicit **Skip Step** and **Skip Tour** controls.
- **Detective Noir Ambience** — Toggle optional smoky detective-noir background music right from the top bar with an adjustable volume slider (`0%–100%`) that remembers your preferred level.
- **Works Offline** — Install Eincryptor to your home screen; Cipher Lab, Signals Lab, Visual Codes, Logic Lab, and OSINT Forensics continue working offline.

## Quick Start

### 1. Requirements

- [Node.js 22+](https://nodejs.org/) and `npm`
- *(Optional, only needed if you edit the Rust cipher engine)* [Rust](https://www.rust-lang.org/tools/install) with `wasm32-unknown-unknown` and [`wasm-pack`](https://github.com/wasm-bindgen/wasm-pack)
- *(Optional, only needed for Stage 2 AI puzzle fairness scoring)* A free API key from [Groq Console](https://console.groq.com/)

### 2. Install & Run

```bash
git clone https://github.com/eitophetamine9/Eincryptor.git
cd Eincryptor
npm install
```

Create a `.env.local` file from the example if you want to enable the AI Puzzle Grader:

```bash
cp .env.example .env.local
```

Add your key inside `.env.local`:

```env
GROQ_API_KEY=your_groq_api_key_here
```

Start the app locally:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

> **No Groq key yet?** Everything else—all 11 Cipher Lab codecs, Signals Lab (Morse, Spectrograms, SSTV, Frames & DTMF), 6-Dot Braille, ASL/FSL Fingerspelling, Logic Lab, OSINT Forensics, Detective BGM, and Stage 1 deterministic puzzle verification—still works out of the box.

## Everyday Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the local Next.js development server at `http://localhost:3000` |
| `npm run build` | Build the Next.js production app |
| `npm run start` | Run the Next.js production build locally |
| `npm run dev:vinext` | Run the Vite/Vinext dev server (`http://localhost:3001`) |
| `npm run build:vinext` | Build the Cloudflare Workers bundle and static assets via Vite + `@cloudflare/vite-plugin` |
| `npm run start:vinext` | Preview the built Cloudflare Worker locally (`vite preview`) |
| `npm run deploy:vinext` | Build and deploy to Cloudflare Workers |
| `npm run build:wasm` | Recompile the Rust cipher core into WebAssembly |
| `npm test` | Run the JavaScript/TypeScript test suite |
| `npm run test:rust` | Run the Rust cipher unit tests |
| `npm run test:all` | Run Rust tests, TypeScript checks, and Vitest together |
| `npm run lint` | Run ESLint code checks |

## Deploying on Cloudflare Workers

Eincryptor deploys natively to **Cloudflare Workers** (`https://eincryptor.phtmn.workers.dev`) using [`vinext`](https://github.com/cloudflare/vinext), `@cloudflare/vite-plugin`, and Cloudflare Workers Builds on every push to `main`:

- **Build command:** `npm run build:vinext`
- **Deploy command:** `npx cf deploy --prebuilt --force`
- **Cloudflare D1 Binding:** `DB` bound to `eincryptor-board` (`cloudflare.config.ts`) persists anonymous ARG dead-drop posts and solve/signal counts globally.
- **Required Secret (for Stage 2 AI Grading):** Add `GROQ_API_KEY` under **Workers & Pages → `eincryptor` → Settings → Variables and Secrets** (Type: **Secret**). Stage 1 deterministic Rust/WASM solvability runs on Cloudflare Workers even without `GROQ_API_KEY`.

## Going Deeper

- **[DOCUMENTATION.md](./DOCUMENTATION.md)** — Full technical reference explaining the Rust/WASM ABI, all 11 cipher & solvability algorithms, Web Audio & BGM controls, prompt-guard security layers, and offline Service Worker architecture.
- **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** — High-level module boundaries and system diagram.
- **[SECURITY.md](./SECURITY.md)** — Multi-layer prompt guard policy, rate limiting, and audit checklist.

## Credits & License

- **Code:** Released under the [MIT License](./LICENSE). Copyright © 2026 `eitophetamine9`.
- **Background Music:** *"Night on the Docks - Sax"* by Kevin MacLeod ([incompetech.com](https://incompetech.com/)), licensed under [Creative Commons: By Attribution 4.0 License (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).
