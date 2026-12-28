export interface MatrixColumnSpec {
  readonly id: string;
  readonly left: string;
  readonly bits: readonly string[];
  readonly fallDuration: string;
  readonly fallDelay: string;
  readonly breatheDuration: string;
  readonly breatheDelay: string;
  readonly emeraldLead: boolean;
}

export const MATRIX_COLUMNS: readonly MatrixColumnSpec[] = [
  {
    id: "m01",
    left: "3%",
    bits: ["0", "1", "0", "0", "1", "0", "0", "1", "1", "0", "1", "0", "0", "1"],
    fallDuration: "19s",
    fallDelay: "-4s",
    breatheDuration: "5.2s",
    breatheDelay: "0s",
    emeraldLead: true,
  },
  {
    id: "m02",
    left: "10%",
    bits: ["1", "0", "1", "1", "0", "0", "1", "0", "1", "1", "0", "1", "0", "0", "1", "1"],
    fallDuration: "24s",
    fallDelay: "-12s",
    breatheDuration: "6.4s",
    breatheDelay: "-1.5s",
    emeraldLead: false,
  },
  {
    id: "m03",
    left: "18%",
    bits: ["0", "0", "1", "1", "0", "1", "0", "1", "0", "0", "1", "1", "1", "0"],
    fallDuration: "21s",
    fallDelay: "-7s",
    breatheDuration: "4.8s",
    breatheDelay: "-2.2s",
    emeraldLead: true,
  },
  {
    id: "m04",
    left: "26%",
    bits: ["1", "1", "0", "1", "0", "0", "1", "1", "0", "1", "1", "0", "0", "1", "0"],
    fallDuration: "27s",
    fallDelay: "-18s",
    breatheDuration: "7.1s",
    breatheDelay: "-0.8s",
    emeraldLead: false,
  },
  {
    id: "m05",
    left: "34%",
    bits: ["0", "1", "1", "0", "1", "0", "1", "0", "1", "0", "0", "1", "1", "0"],
    fallDuration: "18s",
    fallDelay: "-9s",
    breatheDuration: "5.6s",
    breatheDelay: "-3.1s",
    emeraldLead: true,
  },
  {
    id: "m06",
    left: "42%",
    bits: ["1", "0", "0", "1", "0", "1", "1", "0", "0", "1", "0", "1", "1", "1", "0"],
    fallDuration: "25s",
    fallDelay: "-2s",
    breatheDuration: "6.8s",
    breatheDelay: "-1.1s",
    emeraldLead: false,
  },
  {
    id: "m07",
    left: "50%",
    bits: ["0", "1", "0", "1", "1", "0", "0", "1", "0", "1", "1", "0", "1", "0"],
    fallDuration: "22s",
    fallDelay: "-14s",
    breatheDuration: "5.4s",
    breatheDelay: "-2.7s",
    emeraldLead: true,
  },
  {
    id: "m08",
    left: "58%",
    bits: ["1", "1", "0", "0", "1", "0", "0", "1", "1", "0", "1", "0", "0", "1", "1"],
    fallDuration: "26s",
    fallDelay: "-6s",
    breatheDuration: "6.2s",
    breatheDelay: "-0.4s",
    emeraldLead: false,
  },
  {
    id: "m09",
    left: "66%",
    bits: ["0", "0", "1", "0", "1", "1", "1", "0", "0", "1", "0", "0", "1", "1"],
    fallDuration: "20s",
    fallDelay: "-16s",
    breatheDuration: "4.9s",
    breatheDelay: "-1.9s",
    emeraldLead: true,
  },
  {
    id: "m10",
    left: "74%",
    bits: ["1", "0", "1", "0", "1", "1", "0", "0", "1", "0", "1", "1", "0", "0", "1"],
    fallDuration: "28s",
    fallDelay: "-10s",
    breatheDuration: "7.4s",
    breatheDelay: "-3.4s",
    emeraldLead: false,
  },
  {
    id: "m11",
    left: "82%",
    bits: ["0", "1", "1", "1", "0", "0", "1", "0", "1", "1", "0", "1", "0", "1"],
    fallDuration: "19s",
    fallDelay: "-3s",
    breatheDuration: "5.1s",
    breatheDelay: "-2.5s",
    emeraldLead: true,
  },
  {
    id: "m12",
    left: "90%",
    bits: ["1", "0", "0", "0", "1", "1", "0", "1", "0", "1", "1", "0", "0", "1", "0"],
    fallDuration: "23s",
    fallDelay: "-15s",
    breatheDuration: "6.6s",
    breatheDelay: "-0.9s",
    emeraldLead: false,
  },
  {
    id: "m13",
    left: "96%",
    bits: ["0", "1", "1", "0", "0", "0", "1", "1", "1", "0", "1", "0", "1", "1"],
    fallDuration: "21s",
    fallDelay: "-8s",
    breatheDuration: "5.8s",
    breatheDelay: "-1.7s",
    emeraldLead: true,
  },
];

export function BinaryPulseBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="matrix-backdrop-mask pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {MATRIX_COLUMNS.map((column) => (
        <div
          key={column.id}
          style={{
            left: column.left,
            animationDuration: `${column.fallDuration}, ${column.breatheDuration}`,
            animationDelay: `${column.fallDelay}, ${column.breatheDelay}`,
          }}
          className="matrix-column absolute top-0 flex flex-col items-center gap-1.5 font-mono text-[11px] leading-none sm:text-xs"
        >
          {column.bits.map((bit, idx) => {
            const isHead = idx === column.bits.length - 1;
            const isNearHead = idx >= column.bits.length - 3 && !isHead;
            return (
              <span
                key={`${column.id}-${idx}`}
                className={
                  isHead
                    ? column.emeraldLead
                      ? "font-semibold text-[#4ade80]"
                      : "font-semibold text-white"
                    : isNearHead
                      ? column.emeraldLead
                        ? "text-[#4ade80]/75"
                        : "text-zinc-200/80"
                      : "text-zinc-400/70"
                }
              >
                {bit}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
