"use client";

import Image from "next/image";

export type BrandMarkSize = 16 | 32 | 64 | 512;
export type BrandMarkFormat = "png" | "svg";

interface RaccoonBrandMarkProps {
  readonly size: BrandMarkSize;
  readonly format?: BrandMarkFormat;
  readonly framed?: boolean;
  readonly decorative?: boolean;
  readonly className?: string;
}

const PNG_SRC_BY_SIZE: Record<BrandMarkSize, string> = {
  16: "/icons/icon-32.png",
  32: "/icons/icon-64.png",
  64: "/icons/icon-192.png",
  512: "/icons/icon-512.png",
};

const SIZE_CLASS_BY_SIZE: Record<BrandMarkSize, string> = {
  16: "h-4 w-4",
  32: "h-8 w-8",
  64: "h-16 w-16",
  512: "h-full w-full max-w-[512px]",
};

export function RaccoonBrandMark({
  size,
  format = "png",
  framed = true,
  decorative = false,
  className = "",
}: RaccoonBrandMarkProps) {
  const src = format === "svg" ? "/icons/icon.svg" : PNG_SRC_BY_SIZE[size];
  const sizeClass = SIZE_CLASS_BY_SIZE[size];
  const label = "Eincryptor top-hat raccoon icon";

  const imageElement = (
    <Image
      src={src}
      width={size}
      height={size}
      unoptimized
      alt={decorative ? "" : label}
      aria-hidden={decorative ? true : undefined}
      className={[
        "aspect-square shrink-0 object-contain select-none",
        framed ? "h-full w-full" : sizeClass,
        !framed ? className : "",
      ]
        .filter(Boolean)
        .join(" ")}
    />
  );

  if (!framed) {
    return imageElement;
  }

  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      className={[
        "inline-flex aspect-square shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-900/15 bg-zinc-950 p-0.5 dark:border-white/[0.12] dark:bg-[#08120f]",
        sizeClass,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {imageElement}
    </span>
  );
}
