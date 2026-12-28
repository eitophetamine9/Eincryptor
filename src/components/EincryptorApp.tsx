"use client";

import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";
import { useState } from "react";
import { NavigationShell } from "@/components/layout/NavigationShell";
import { CipherLabView } from "@/components/views/CipherLabView";
import { MorseTapperView } from "@/components/views/MorseTapperView";
import { OverviewView } from "@/components/views/OverviewView";
import { PuzzleGraderView } from "@/components/views/PuzzleGraderView";
import { VisualCodesView } from "@/components/views/VisualCodesView";
import { usePwaStatus } from "@/hooks/usePwaStatus";
import { useWasmEngine } from "@/hooks/useWasmEngine";
import type { AppTab } from "@/types/navigation";

export function EincryptorApp() {
  const [activeTab, setActiveTab] = useState<AppTab>("overview");
  const engineState = useWasmEngine();
  const { isOffline } = usePwaStatus();
  const prefersReduced = useReducedMotion();

  const renderActiveView = () => {
    switch (activeTab) {
      case "overview":
        return (
          <OverviewView engineState={engineState} onNavigate={setActiveTab} />
        );
      case "cipher-lab":
        return <CipherLabView engineState={engineState} />;
      case "morse-tapper":
        return <MorseTapperView engineState={engineState} />;
      case "visual-codes":
        return <VisualCodesView engineState={engineState} />;
      case "ai-grader":
        return <PuzzleGraderView engineState={engineState} />;
      default: {
        const _exhaustive: never = activeTab;
        return _exhaustive;
      }
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <NavigationShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        engineState={engineState}
        isOffline={isOffline}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -8 }}
            transition={{
              duration: prefersReduced ? 0 : 0.22,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {renderActiveView()}
          </motion.div>
        </AnimatePresence>
      </NavigationShell>
    </MotionConfig>
  );
}
