"use client";
// Step-by-step welcome guide shown on a visitor's first visit.
// It can be reopened with openOnboardingTour() (used by the Demo mode badge).
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, MousePointerClick, FileSearch, ListChecks, LayoutDashboard, FlaskConical, X } from "lucide-react";

const SEEN_KEY = "ai-document-reading-tour-seen";
const OPEN_EVENT = "demo-open-tour";

export function openOnboardingTour() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

const STEPS = [
  {
    icon: Sparkles,
    title: "Welcome to AI Document Reading",
    body: "This app reads accounting documents (invoices, bank statements and bank mutation spreadsheets) the way an accountant would. It works out what kind of document each one is from your company's point of view, then pulls out the fields.",
  },
  {
    icon: MousePointerClick,
    title: "1. Pick a sample document",
    body: "On the Upload page, click one of the sample cards. Use the Document tab for invoices and bank statements, and the Bank Reconciliation tab for the Excel file of bank mutations. The right company is selected for you.",
  },
  {
    icon: FileSearch,
    title: "2. Watch it work, then check the result",
    body: "Each processing step appears as it happens. When it finishes, you'll read why the document got its type, see the extracted fields, and can click “View source” to compare them with the original file.",
  },
  {
    icon: ListChecks,
    title: "3. Review it in the Documents logs",
    body: "Open Documents in the sidebar menu. New documents arrive as Pending. Select one and click Accept or Reject. A rejected document can be corrected with the edit button and sent back for review.",
  },
  {
    icon: LayoutDashboard,
    title: "4. See the totals and export",
    body: "The Dashboard counts documents by type and status. Export File builds an Excel report for a date range (for example May 2025).",
  },
  {
    icon: FlaskConical,
    title: "This is a demo",
    body: "Results are prepared in advance from the real sample files, so you don't need an API key or a login. The original app sends each document to the OpenAI API. Your changes stay in this browser only. Use the Demo mode badge at the bottom left to reset the demo or open this guide again.",
  },
];

export default function OnboardingTour() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(SEEN_KEY)) setOpen(true);
    } catch {
      setOpen(true);
    }
    const onOpen = () => {
      setStep(0);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  const close = () => {
    setOpen(false);
    try {
      window.localStorage.setItem(SEEN_KEY, "1");
    } catch {
      // storage blocked: the guide shows again next visit
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") setStep((s) => Math.min(s + 1, STEPS.length - 1));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(s - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const current = STEPS[step];
  const Icon = current.icon;
  const isLast = step === STEPS.length - 1;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[10001] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 font-sans"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tour-title"
        >
          <motion.div
            className="relative w-full max-w-md rounded-2xl border border-white/20 bg-[#0d1530] p-6 shadow-2xl text-white"
            initial={{ scale: 0.96, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 12 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
          >
            <button
              onClick={close}
              className="absolute top-3 right-3 p-1 rounded-full cursor-pointer hover:bg-white/10"
              aria-label="Close guide"
            >
              <X className="w-5 h-5 text-white/70" />
            </button>

            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.18 }}
              >
                <div className="p-3 rounded-full bg-[#4665ED]/30 w-fit mb-4">
                  <Icon className="w-6 h-6 text-blue-200" />
                </div>
                <h2 id="tour-title" className="text-xl font-semibold mb-2">
                  {current.title}
                </h2>
                <p className="text-white/75 text-sm leading-relaxed min-h-[7rem]">{current.body}</p>
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center justify-center gap-1.5 my-5" aria-hidden="true">
              {STEPS.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full transition-all ${i === step ? "w-6 bg-[#4665ED]" : "w-1.5 bg-white/25"}`}
                />
              ))}
            </div>

            <div className="flex items-center justify-between gap-3">
              <button onClick={close} className="text-sm text-white/60 hover:text-white cursor-pointer">
                Skip
              </button>
              <div className="flex items-center gap-2">
                {step > 0 && (
                  <button
                    onClick={() => setStep(step - 1)}
                    className="px-4 py-2 rounded-lg text-sm cursor-pointer bg-white/10 hover:bg-white/20"
                  >
                    Back
                  </button>
                )}
                <button
                  onClick={() => (isLast ? close() : setStep(step + 1))}
                  className="px-4 py-2 rounded-lg text-sm font-medium cursor-pointer bg-gradient-to-r from-[#4665ED] to-blue-500 hover:opacity-90"
                >
                  {isLast ? "Start the demo" : "Next"}
                </button>
              </div>
            </div>
            <p className="text-center text-white/40 text-xs mt-3">
              Step {step + 1} of {STEPS.length}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
