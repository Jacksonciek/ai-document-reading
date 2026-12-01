"use client";
// Small "Demo mode" label shown on every page, with the reset button.
import { useState } from "react";
import { FlaskConical, RotateCcw, X, HelpCircle } from "lucide-react";
import { openOnboardingTour } from "./OnboardingTour";
import { resetDemo } from "@/demo/store";
import { clearUsedScenarios } from "@/demo/scenarios";

export const DEMO_NOTE =
  "Demo mode: guided scenarios with pre-computed results. The original app sends documents to the OpenAI API from a Flask backend.";

export function resetDemoAndReload() {
  resetDemo();
  clearUsedScenarios();
  window.location.reload();
}

export default function DemoBadge() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-4 left-4 z-[9000] font-sans max-w-[calc(100vw-2rem)]">
      {open ? (
        <div className="w-80 max-w-full rounded-xl border border-amber-300/30 bg-black/80 backdrop-blur-md p-4 shadow-2xl text-sm text-white/80">
          <div className="flex items-start justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
              <FlaskConical className="w-4 h-4" /> Demo mode
            </span>
            <button onClick={() => setOpen(false)} className="p-0.5 rounded cursor-pointer hover:bg-white/10" aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="mb-2">{DEMO_NOTE}</p>
          <p className="mb-3 text-white/60">
            Everything you change here is stored only in this browser. Nothing is sent to a server.
          </p>
          <button
            onClick={() => {
              setOpen(false);
              openOnboardingTour();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 mr-2 rounded-lg cursor-pointer bg-white/10 hover:bg-white/20 text-white"
          >
            <HelpCircle className="w-4 h-4" /> How to use
          </button>
          <button
            onClick={() => {
              if (window.confirm("Reset the demo? Your uploads, edits and status changes in this browser will be cleared.")) {
                resetDemoAndReload();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer bg-white/10 hover:bg-white/20 text-white"
          >
            <RotateCcw className="w-4 h-4" /> Reset demo
          </button>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full cursor-pointer border border-amber-300/40 bg-black/70 backdrop-blur-md text-amber-300 text-xs font-semibold shadow-lg hover:bg-black/85"
          title={DEMO_NOTE}
        >
          <FlaskConical className="w-3.5 h-3.5" /> Demo mode
        </button>
      )}
    </div>
  );
}
