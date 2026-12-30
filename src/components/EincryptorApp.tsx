"use client";

import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";
import { useState } from "react";
import { NavigationShell } from "@/components/layout/NavigationShell";
import { WalkthroughOverlay } from "@/components/layout/WalkthroughOverlay";
import { ArgHubView } from "@/components/views/ArgHubView";
import { CipherLabView } from "@/components/views/CipherLabView";
import { LogicLabView } from "@/components/views/LogicLabView";
import { OsintLabView } from "@/components/views/OsintLabView";
import { OverviewView } from "@/components/views/OverviewView";
import { PuzzleGraderView } from "@/components/views/PuzzleGraderView";
import { SignalLabView } from "@/components/views/SignalLabView";
import { VisualCodesView } from "@/components/views/VisualCodesView";
import { WALKTHROUGH_STEPS } from "@/data/walkthrough";
import { usePwaStatus } from "@/hooks/usePwaStatus";
import { useWalkthrough } from "@/hooks/useWalkthrough";
import { useWasmEngine } from "@/hooks/useWasmEngine";
import type { AppTab } from "@/types/navigation";

export function EincryptorApp() {
  const [activeTab, setActiveTab] = useState<AppTab>("overview");
  const engineState = useWasmEngine();
  const { isOffline } = usePwaStatus();
  const walkthrough = useWalkthrough(setActiveTab);
  const prefersReduced = useReducedMotion();

  const currentStep = walkthrough.isOpen
    ? WALKTHROUGH_STEPS[walkthrough.stepIndex]
    : undefined;

  const renderActiveView = () => {
    switch (activeTab) {
      case "overview":
        return (
          <OverviewView
            engineState={engineState}
            onNavigate={setActiveTab}
            onStartTour={() => walkthrough.open(0)}
          />
        );
      case "cipher-lab":
        return (
          <CipherLabView
            engineState={engineState}
            guidedCipher={currentStep?.cipherFocus}
          />
        );
      case "signal-lab":
        return (
          <SignalLabView
            engineState={engineState}
            guidedMode={currentStep?.signalFocus}
          />
        );
      case "visual-codes":
        return (
          <VisualCodesView
            engineState={engineState}
            guidedMode={currentStep?.visualFocus}
          />
        );
      case "logic-lab":
        return (
          <LogicLabView
            engineState={engineState}
            guidedMode={currentStep?.logicFocus}
          />
        );
      case "osint-lab":
        return (
          <OsintLabView
            engineState={engineState}
            guidedMode={currentStep?.osintFocus}
          />
        );
      case "arg-hub":
        return (
          <ArgHubView
            onNavigateTab={setActiveTab}
            guidedMode={currentStep?.argHubFocus}
          />
        );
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
        onOpenWalkthrough={() =>
          walkthrough.isOpen ? walkthrough.close(true) : walkthrough.open(0)
        }
        walkthroughOpen={walkthrough.isOpen}
        walkthroughBadge={!walkthrough.hasCompleted}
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
      <WalkthroughOverlay controller={walkthrough} />
    </MotionConfig>
  );
}
