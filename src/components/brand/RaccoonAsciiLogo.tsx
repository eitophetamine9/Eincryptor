"use client";

export const HERO_RACCOON_ASCII = [
  "        .-----------.",
  "        |  _______  |",
  "        | |=======| |",
  "     ___|_|_______|_|___",
  "    '---.___________,---'",
  "       / /\\       /\\ \\",
  "      | /  \\_____/  \\ |",
  "      ||  .-------.  ||",
  "      || ( [o]_[o] ) ||",
  "     ==\\  \\   v   /  /==",
  "     ===\\  '-----'  /===",
  "         \\  \\===/  /",
  "          '-.___.-'",
].join("\n");

export function RaccoonAsciiHero({
  verified = false,
}: {
  readonly verified?: boolean;
}) {
  return (
    <div className="relative mx-auto w-full max-w-[340px] overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0a0a0a]/95 px-4 py-5 shadow-[0_24px_80px_rgba(0,0,0,0.9)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
      <div className="mb-3 flex items-center justify-between border-b border-white/[0.06] pb-2.5">
        <span className="font-mono text-[10px] tracking-[0.2em] text-zinc-500 uppercase">
          EINCRYPTOR // MASK-01
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-zinc-400">
          <span
            className={[
              "h-1.5 w-1.5 rounded-full",
              verified ? "bg-[#4ade80]" : "bg-zinc-500",
            ].join(" ")}
          />
          {verified ? "VERIFIED" : "SYNCING"}
        </span>
      </div>
      <pre
        aria-label="Monochrome ASCII art of a raccoon wearing a top hat"
        className="mx-auto w-fit overflow-hidden font-mono text-[10px] leading-[1.2] tracking-[0.02em] text-zinc-200 select-none sm:text-[11px]"
      >
        {HERO_RACCOON_ASCII}
      </pre>
      <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 font-mono text-[10px] text-zinc-500">
        <span>RUST/WASM CORE</span>
        <span>ZERO-HALLUCINATION</span>
      </div>
    </div>
  );
}

export function RaccoonNavMonogram() {
  return (
    <div className="flex items-center gap-2.5">
      <div
        aria-hidden="true"
        className="flex h-8 w-8 flex-col items-center justify-center rounded-xl border border-white/[0.12] bg-[#111111] font-mono text-[7px] leading-[1.05] text-zinc-200 select-none"
      >
        <span>.===.</span>
        <span>[o_o]</span>
        <span>\=v=/</span>
      </div>
      <div className="flex flex-col text-left">
        <span className="text-sm font-semibold tracking-[-0.03em] text-white">
          Eincryptor
        </span>
        <span className="font-mono text-[9px] tracking-[0.16em] text-zinc-500 uppercase">
          ARG LAB
        </span>
      </div>
    </div>
  );
}
