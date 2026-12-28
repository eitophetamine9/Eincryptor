"use client";

import type { FingerState, HandPosture } from "@/data/fingerspelling";

interface HandGlyphProps {
  readonly glyph: string;
  readonly posture: HandPosture;
  readonly compact?: boolean;
}

function fingerHeight(state: FingerState, baseHeight: number): number {
  switch (state) {
    case "up":
      return baseHeight;
    case "crossed":
      return baseHeight - 2;
    case "bent":
      return Math.round(baseHeight * 0.56);
    case "side":
      return Math.round(baseHeight * 0.45);
    case "closed":
      return 12;
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}

export function HandGlyph({ glyph, posture, compact = false }: HandGlyphProps) {
  const fingers: readonly {
    readonly key: string;
    readonly x: number;
    readonly state: FingerState;
    readonly base: number;
  }[] = [
    { key: "index", x: 31, state: posture.index, base: 34 },
    { key: "middle", x: 42, state: posture.middle, base: 38 },
    { key: "ring", x: 53, state: posture.ring, base: 34 },
    { key: "pinky", x: 64, state: posture.pinky, base: 27 },
  ];

  const sizeClass = compact ? "h-16 w-16" : "h-24 w-24";

  return (
    <svg
      viewBox="0 0 96 96"
      role="img"
      aria-label={`Fingerspelling posture diagram for ${glyph}`}
      className={`${sizeClass} shrink-0`}
    >
      <rect
        x="27"
        y="50"
        width="44"
        height="30"
        rx="11"
        fill="#111111"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1.5"
      />

      {fingers.map((finger) => {
        const h = fingerHeight(finger.state, finger.base);
        const y = 52 - h;
        const isExtended =
          finger.state === "up" ||
          finger.state === "crossed" ||
          finger.state === "side";
        const xOffset =
          finger.state === "crossed" && finger.key === "middle" ? -4 : 0;

        if (finger.state === "side") {
          return (
            <rect
              key={finger.key}
              x={finger.x - 16}
              y={38 + (finger.key === "middle" ? 9 : 0)}
              width="24"
              height="7"
              rx="3.5"
              fill="#ffffff"
              fillOpacity="0.9"
            />
          );
        }

        return (
          <g key={finger.key}>
            <rect
              x={finger.x + xOffset}
              y={y}
              width="7.5"
              height={h + 4}
              rx="3.75"
              fill={isExtended ? "#ffffff" : "#27272a"}
              fillOpacity={isExtended ? 0.92 : 0.85}
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="1"
            />
            {finger.state === "bent" ? (
              <circle
                cx={finger.x + 3.75}
                cy={y + 4}
                r="2.2"
                fill="#ffffff"
                fillOpacity="0.7"
              />
            ) : null}
          </g>
        );
      })}

      {posture.thumb === "side" ? (
        <rect
          x="10"
          y="54"
          width="20"
          height="7.5"
          rx="3.75"
          fill="#ffffff"
          fillOpacity="0.92"
        />
      ) : posture.thumb === "up" ? (
        <rect
          x="18"
          y="38"
          width="7.5"
          height="22"
          rx="3.75"
          fill="#ffffff"
          fillOpacity="0.92"
        />
      ) : posture.thumb === "bent" ? (
        <rect
          x="19"
          y="48"
          width="14"
          height="7.5"
          rx="3.75"
          fill="#d4d4d8"
          fillOpacity="0.85"
        />
      ) : (
        <rect
          x="29"
          y="58"
          width="18"
          height="6.5"
          rx="3.25"
          fill="#3f3f46"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1"
        />
      )}

      {posture.motion === "arc" ? (
        <path
          d="M74 30 C82 40, 82 54, 72 60"
          fill="none"
          stroke="rgba(255,255,255,0.6)"
          strokeWidth="1.5"
          strokeDasharray="3 2"
        />
      ) : null}
      {posture.motion === "wave" ? (
        <path
          d="M28 16 Q38 10 48 16 T68 16"
          fill="none"
          stroke="rgba(255,255,255,0.6)"
          strokeWidth="1.5"
        />
      ) : null}
      {posture.motion === "trace" ? (
        <path
          d="M28 14 L52 14 L34 26 L56 26"
          fill="none"
          stroke="rgba(255,255,255,0.6)"
          strokeWidth="1.5"
        />
      ) : null}
      {posture.motion === "tilt" ? (
        <path
          d="M74 44 L74 62 M70 58 L74 62 L78 58"
          fill="none"
          stroke="rgba(255,255,255,0.6)"
          strokeWidth="1.5"
        />
      ) : null}
    </svg>
  );
}
