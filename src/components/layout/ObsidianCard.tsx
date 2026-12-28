"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

interface ObsidianCardProps {
  readonly children: ReactNode;
  readonly className?: string;
  readonly delay?: number;
  readonly interactive?: boolean;
}

export function ObsidianCard({
  children,
  className = "",
  delay = 0,
  interactive = false,
}: ObsidianCardProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.section
      initial={prefersReduced ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: prefersReduced ? 0 : 0.45,
        delay: prefersReduced ? 0 : delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={[
        "relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0a0a0a] p-5 sm:p-6",
        interactive
          ? "transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/[0.15]"
          : "",
        className,
      ].join(" ")}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/[0.14] to-transparent" />
      {children}
    </motion.section>
  );
}
