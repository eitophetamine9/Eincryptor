"use client";

import { RaccoonBrandMark } from "@/components/brand/RaccoonBrandMark";

export function RaccoonAsciiHero({
  verified = false,
}: {
  readonly verified?: boolean;
}) {
  return (
    <div className="relative mx-auto w-full max-w-[340px] overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0a0a0a]/95 px-5 py-5 shadow-[0_24px_80px_rgba(0,0,0,0.9)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
      <div className="mb-4 flex items-center justify-between border-b border-white/[0.06] pb-2.5">
        <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-zinc-500 uppercase">
          <RaccoonBrandMark size={16} framed={false} decorative />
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

      <div className="relative flex items-center justify-center py-2">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(74,222,128,0.16)_0%,rgba(16,185,129,0.04)_52%,transparent_75%)] blur-xl"
        />
        <RaccoonBrandMark
          size={512}
          format="png"
          framed={false}
          className="relative z-10 w-52 sm:w-60"
        />
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-2.5 font-mono text-[10px] text-zinc-500">
        <span>RUST/WASM CORE</span>
        <span>11 CODECS</span>
      </div>
    </div>
  );
}

export function RaccoonNavMonogram() {
  return (
    <div className="flex items-center gap-2.5">
      <RaccoonBrandMark size={32} framed decorative />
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
