const BINARY_CELLS: readonly {
  readonly id: string;
  readonly bits: string;
  readonly top: string;
  readonly left: string;
  readonly delay: string;
  readonly duration: string;
  readonly tint: "silver" | "emerald";
}[] = [
  { id: "b01", bits: "01001001", top: "6%", left: "4%", delay: "0s", duration: "5.2s", tint: "silver" },
  { id: "b02", bits: "10110", top: "14%", left: "22%", delay: "1.4s", duration: "6.4s", tint: "emerald" },
  { id: "b03", bits: "00110101", top: "9%", left: "46%", delay: "2.6s", duration: "5.8s", tint: "silver" },
  { id: "b04", bits: "1101", top: "18%", left: "73%", delay: "0.7s", duration: "4.9s", tint: "emerald" },
  { id: "b05", bits: "01101010", top: "11%", left: "88%", delay: "3.1s", duration: "6.8s", tint: "silver" },
  { id: "b06", bits: "10010110", top: "30%", left: "8%", delay: "2.1s", duration: "6.1s", tint: "emerald" },
  { id: "b07", bits: "0101", top: "36%", left: "34%", delay: "0.4s", duration: "5.4s", tint: "silver" },
  { id: "b08", bits: "11001001", top: "28%", left: "61%", delay: "3.7s", duration: "7.2s", tint: "silver" },
  { id: "b09", bits: "00101110", top: "41%", left: "84%", delay: "1.8s", duration: "5.6s", tint: "emerald" },
  { id: "b10", bits: "10101100", top: "55%", left: "5%", delay: "2.9s", duration: "6.5s", tint: "silver" },
  { id: "b11", bits: "01110", top: "60%", left: "26%", delay: "0.9s", duration: "4.8s", tint: "emerald" },
  { id: "b12", bits: "00100111", top: "52%", left: "52%", delay: "4.1s", duration: "6.9s", tint: "silver" },
  { id: "b13", bits: "11100100", top: "64%", left: "76%", delay: "1.2s", duration: "5.5s", tint: "silver" },
  { id: "b14", bits: "010110", top: "76%", left: "14%", delay: "3.4s", duration: "6.2s", tint: "emerald" },
  { id: "b15", bits: "10001101", top: "82%", left: "42%", delay: "0.5s", duration: "5.9s", tint: "silver" },
  { id: "b16", bits: "01100011", top: "79%", left: "68%", delay: "2.4s", duration: "6.6s", tint: "emerald" },
  { id: "b17", bits: "1010", top: "89%", left: "89%", delay: "1.6s", duration: "5.1s", tint: "silver" },
  { id: "b18", bits: "00011010", top: "91%", left: "28%", delay: "3.9s", duration: "7.1s", tint: "silver" },
];

export function BinaryPulseBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {BINARY_CELLS.map((cell) => (
        <span
          key={cell.id}
          style={{
            top: cell.top,
            left: cell.left,
            animationDelay: cell.delay,
            animationDuration: cell.duration,
          }}
          className={[
            "binary-pulse-glyph absolute whitespace-nowrap font-mono text-[11px] tracking-[0.26em] sm:text-xs",
            cell.tint === "emerald" ? "text-[#4ade80]" : "text-zinc-300",
          ].join(" ")}
        >
          {cell.bits}
        </span>
      ))}
    </div>
  );
}
