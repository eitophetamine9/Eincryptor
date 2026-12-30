"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  Binary,
  Compass,
  Eye,
  Globe,
  Grid3X3,
  LayoutGrid,
  Radio,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { RaccoonNavMonogram } from "@/components/brand/RaccoonAsciiLogo";
import { BgmController } from "@/components/layout/BgmController";
import { BinaryPulseBackdrop } from "@/components/layout/BinaryPulseBackdrop";
import type { WasmEngineState } from "@/hooks/useWasmEngine";
import { NAV_ITEMS, type AppTab } from "@/types/navigation";

interface NavigationShellProps {
  readonly activeTab: AppTab;
  readonly onSelectTab: (tab: AppTab) => void;
  readonly onOpenWalkthrough: () => void;
  readonly walkthroughOpen: boolean;
  readonly walkthroughBadge?: boolean;
  readonly engineState: WasmEngineState;
  readonly isOffline: boolean;
  readonly children: ReactNode;
}

function renderTabIcon(tab: AppTab, className: string) {
  switch (tab) {
    case "overview":
      return <LayoutGrid className={className} aria-hidden="true" />;
    case "cipher-lab":
      return <Binary className={className} aria-hidden="true" />;
    case "signal-lab":
      return <Radio className={className} aria-hidden="true" />;
    case "visual-codes":
      return <Eye className={className} aria-hidden="true" />;
    case "logic-lab":
      return <Grid3X3 className={className} aria-hidden="true" />;
    case "osint-lab":
      return <ScanSearch className={className} aria-hidden="true" />;
    case "arg-hub":
      return <Globe className={className} aria-hidden="true" />;
    case "ai-grader":
      return <ShieldCheck className={className} aria-hidden="true" />;
    default: {
      const _exhaustive: never = tab;
      return _exhaustive;
    }
  }
}

export function NavigationShell({
  activeTab,
  onSelectTab,
  onOpenWalkthrough,
  walkthroughOpen,
  walkthroughBadge = false,
  engineState,
  isOffline,
  children,
}: NavigationShellProps) {
  const isReady = engineState.status === "ready";
  const isError = engineState.status === "error";
  const prefersReduced = useReducedMotion();
  const mobileTabRefs = useRef<Partial<Record<AppTab, HTMLButtonElement | null>>>(
    {}
  );

  useEffect(() => {
    const activeButton = mobileTabRefs.current[activeTab];
    if (activeButton && typeof activeButton.scrollIntoView === "function") {
      activeButton.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth",
        inline: "center",
        block: "nearest",
      });
    }
  }, [activeTab, prefersReduced]);

  return (
    <div className="relative min-h-screen bg-black text-zinc-100">
      <BinaryPulseBackdrop />
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-black/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 2xl:max-w-[1440px]">
          <button
            type="button"
            onClick={() => onSelectTab("overview")}
            className="min-h-11 shrink-0 rounded-xl px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            aria-label="Go to Eincryptor Overview"
          >
            <RaccoonNavMonogram />
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden shrink-0 items-center gap-0.5 rounded-full border border-white/[0.08] bg-[#0a0a0a]/90 p-1 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = item.id === activeTab;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={[
                    "relative flex min-h-11 items-center gap-1.5 rounded-full px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white xl:px-2.5 2xl:px-3",
                    isActive ? "text-white" : "text-zinc-400 hover:text-zinc-200",
                  ].join(" ")}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-full border border-white/[0.12] bg-white/[0.08]"
                    />
                  ) : null}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {renderTabIcon(item.id, "h-3.5 w-3.5 shrink-0")}
                    <span className="hidden 2xl:inline">{item.label}</span>
                    <span className="2xl:hidden">{item.shortLabel}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onOpenWalkthrough}
              aria-pressed={walkthroughOpen}
              aria-label="Open interactive walkthrough tutorial"
              className={[
                "relative inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full border px-2.5 font-mono text-[11px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white xl:px-3",
                walkthroughOpen
                  ? "border-white/30 bg-white text-black"
                  : "border-white/[0.08] bg-[#111111] text-zinc-300 hover:border-white/[0.2] hover:text-white",
              ].join(" ")}
            >
              <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline lg:hidden xl:inline">TOUR</span>
              {walkthroughBadge && !walkthroughOpen ? (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-white"
                />
              ) : null}
            </button>
            <BgmController />
            {isOffline ? (
              <span className="hidden shrink-0 items-center rounded-full border border-white/[0.12] bg-[#111111] px-2.5 py-1.5 font-mono text-[10px] whitespace-nowrap text-zinc-300 xl:inline-flex">
                OFFLINE
              </span>
            ) : null}
            <div
              className={[
                "hidden shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-mono text-[11px] whitespace-nowrap min-[400px]:inline-flex xl:px-3",
                isReady
                  ? "border-emerald-400/20 bg-emerald-400/[0.08] text-[#4ade80]"
                  : "border-white/[0.08] bg-[#111111] text-zinc-400",
              ].join(" ")}
            >
              <span
                className={[
                  "h-1.5 w-1.5 shrink-0 rounded-full",
                  isReady ? "bg-[#4ade80]" : "bg-zinc-500",
                ].join(" ")}
              />
              <span className="hidden sm:inline lg:hidden xl:inline">
                {isReady ? "WASM READY" : isError ? "WASM ERROR" : "LOADING"}
              </span>
              <span className="sm:hidden lg:inline xl:hidden">
                {isReady ? "WASM" : isError ? "ERR" : "..."}
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 lg:pb-16">
        {children}
      </main>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-3 z-50 mx-auto w-[calc(100%-1.5rem)] max-w-lg lg:hidden"
      >
        <div className="relative overflow-hidden rounded-full border border-white/[0.1] bg-[#0a0a0a]/95 shadow-[0_14px_48px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
          <div className="flex items-center gap-1 overflow-x-auto p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {NAV_ITEMS.map((item) => {
              const isActive = item.id === activeTab;
              return (
                <button
                  key={item.id}
                  ref={(node) => {
                    mobileTabRefs.current[item.id] = node;
                  }}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? "page" : undefined}
                  aria-label={item.label}
                  className={[
                    "relative flex min-h-12 min-w-[58px] flex-1 shrink-0 flex-col items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[10px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white",
                    isActive ? "text-black" : "text-zinc-400 hover:text-zinc-200",
                  ].join(" ")}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="mobile-nav-pill"
                      transition={{ type: "spring", stiffness: 450, damping: 36 }}
                      className="absolute inset-0 rounded-full bg-white"
                    />
                  ) : null}
                  <span className="relative z-10 flex flex-col items-center gap-0.5">
                    {renderTabIcon(item.id, "h-4 w-4")}
                    <span>{item.shortLabel}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-5 bg-gradient-to-l from-[#0a0a0a] to-transparent"
          />
        </div>
      </nav>
    </div>
  );
}
