"use client";
// Guided tour: shown on a visitor's first visit, reopened with openOnboardingTour().
// Each step navigates to its page, spotlights the part of the page it explains,
// and places the explanation card next to it.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

const SEEN_KEY = "ai-document-reading-tour-seen";
const STATE_KEY = "ai-document-reading-tour-step";
const OPEN_EVENT = "demo-open-tour";

export function openOnboardingTour() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

// --- target finders (the first visible match wins) --------------------------
const visible = (el) => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};
const firstVisible = (els) => [...els].find(visible) || null;
const byText = (selector, text) =>
  firstVisible([...document.querySelectorAll(selector)].filter((el) => el.textContent.trim() === text));
const closestOf = (el, selector) => (el ? el.closest(selector) : null);

const STEPS = [
  {
    path: "/",
    title: "Welcome to AI Document Reading",
    body: "This app reads accounting documents such as invoices, bank statements and bank mutation spreadsheets. For each one it decides the document type from the selected company's point of view and extracts the fields. This tour moves through the app and shows each part. Use Next, or the arrow keys.",
  },
  {
    path: "/",
    title: "Pick a sample document",
    body: "Start here. Each card is a real sample file and the company it is read for. Click a card and the company is selected for you. The app reads the document and shows each processing step as it happens.",
    target: () => document.querySelector('[data-tour="scenario-picker"]'),
  },
  {
    path: "/",
    title: "Two kinds of upload",
    body: "Document covers invoices and bank statements (images and PDFs). Bank Reconciliation takes an Excel file of bank mutations and matches each row to an invoice reference.",
    target: () => closestOf(byText("button", "Bank Reconciliation"), "div.rounded-full"),
  },
  {
    path: "/",
    title: "Check the AI result",
    body: "After processing, a result panel explains why the document got its type (for example, “the company appears in the From block, so it is a Sales Invoice”), lists the extracted fields, and has a View source button that opens the original file for comparison.",
    target: () => document.querySelector('[data-tour="scenario-picker"]'),
  },
  {
    path: "/sales-invoice-logs/",
    title: "Review in the Documents logs",
    body: "Every processed document lands here as Pending. Tick one or more rows, then click Accept or Reject. You can filter by status and by company. Purchase Invoice and Bank Statement have their own logs in the Documents menu.",
    target: () => closestOf(byText("button", "Accept"), "div"),
  },
  {
    path: "/sales-invoice-logs/",
    title: "Correct and resubmit",
    body: "Each row shows the extracted client, invoice number, due date and total. Expand a row to see its items and taxes. A rejected document can be fixed with the edit button and sent back to Pending.",
    target: () => firstVisible(document.querySelectorAll("table tbody tr")),
  },
  {
    path: "/dashboard/",
    title: "Dashboard",
    body: "Totals for all documents: accepted, pending and rejected, broken down by document type, plus the latest updates. The numbers change as you process and review documents.",
    target: () => closestOf(byText("h3, p, span, div", "TOTAL DOCUMENTS") || byText("h3, p, span, div", "Total Documents"), ".grid"),
  },
  {
    path: "/export-file/",
    title: "Export to Excel",
    body: "Choose a document type, optionally a company, and a date range (try 05/01/2025 to 05/31/2025). Then click Generate Excel to download a report with one row per line item or bank transaction.",
    target: () => closestOf(byText("h3, h4, p, span, div", "Bank Statements"), ".grid"),
  },
  {
    path: "/list-company/",
    title: "Companies",
    body: "The companies whose documents are processed. Each description tells the AI which business it is reading for. Add companies under Create Company, or edit one here.",
    target: () => closestOf(byText("h3, h2, div", "Tokyo Consulting Group"), "div.rounded-xl, div.rounded-2xl"),
  },
  {
    path: "/",
    title: "You're ready",
    body: "This is a demo. The results were prepared in advance from the real sample files, so you don't need an API key or a login. The original app sends each document to the OpenAI API. Your changes stay in this browser. Use the Demo mode badge to reset the demo or replay this tour.",
    target: () => document.querySelector('[data-tour="demo-badge"]'),
  },
];

const PAD = 8;
const CARD_W = 360;

function readStep() {
  try {
    const raw = window.sessionStorage.getItem(STATE_KEY);
    return raw === null ? null : Number(raw);
  } catch {
    return null;
  }
}
function writeStep(step) {
  try {
    if (step === null) window.sessionStorage.removeItem(STATE_KEY);
    else window.sessionStorage.setItem(STATE_KEY, String(step));
  } catch {
    // ignore
  }
}

export default function OnboardingTour() {
  const router = useRouter();
  const pathname = usePathname();
  const [step, setStep] = useState(null); // null = closed
  const [rect, setRect] = useState(null);
  const [viewport, setViewport] = useState({ w: 1024, h: 768 });
  const cardRef = useRef(null);
  const [cardH, setCardH] = useState(260);

  // Measure the card so it can sit fully above or below the highlighted element.
  useLayoutEffect(() => {
    if (cardRef.current) setCardH(cardRef.current.offsetHeight);
  });

  // Start on the first visit, or resume after a reload in the middle of the tour.
  useEffect(() => {
    const resume = readStep();
    let seen = false;
    try {
      seen = !!window.localStorage.getItem(SEEN_KEY);
    } catch {
      // ignore
    }
    if (resume !== null) setStep(resume);
    else if (!seen) setStep(0);
    const onOpen = () => setStep(0);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => writeStep(step), [step]);

  const close = useCallback(() => {
    setStep(null);
    setRect(null);
    try {
      window.localStorage.setItem(SEEN_KEY, "1");
    } catch {
      // ignore
    }
  }, []);

  const current = step === null ? null : STEPS[step];
  const normalize = (p) => (p.endsWith("/") ? p : `${p}/`);

  // Go to the step's page.
  useEffect(() => {
    if (!current) return;
    if (normalize(pathname) !== normalize(current.path)) {
      setRect(null);
      router.push(current.path);
    }
  }, [current, pathname, router]);

  // Find and follow the highlighted element (pages load data after rendering, so poll briefly).
  useLayoutEffect(() => {
    if (!current) return;
    setRect(null);
    if (!current.target || normalize(pathname) !== normalize(current.path)) return;
    let el = null;
    let tries = 0;
    let scrolled = false;
    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      if (!el || !document.contains(el)) el = current.target();
      if (!el) return;
      if (!scrolled) {
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        scrolled = true;
      }
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    measure();
    const poll = setInterval(() => {
      tries += 1;
      measure();
      if (tries > 60) clearInterval(poll); // keep following for ~9s (scroll, data loading)
    }, 150);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      clearInterval(poll);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [current, pathname]);

  useEffect(() => {
    if (step === null) return;
    const onKey = (e) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") setStep((s) => (s < STEPS.length - 1 ? s + 1 : s));
      if (e.key === "ArrowLeft") setStep((s) => (s > 0 ? s - 1 : s));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, close]);

  if (!current) return null;
  const isLast = step === STEPS.length - 1;
  const onPage = normalize(pathname) === normalize(current.path);
  const waiting = current.target && onPage && !rect;

  // Card position: below the target if there is room, otherwise above, otherwise centered.
  const cardW = Math.min(CARD_W, viewport.w - 32);
  let cardStyle = { left: (viewport.w - cardW) / 2, top: Math.max(16, viewport.h / 2 - 140) };
  if (rect) {
    const left = Math.min(Math.max(16, rect.left + rect.width / 2 - cardW / 2), viewport.w - cardW - 16);
    const below = rect.top + rect.height + PAD + 12;
    const above = rect.top - PAD - 12 - cardH;
    if (below + cardH < viewport.h - 8) cardStyle = { left, top: below };
    else if (above > 8) cardStyle = { left, top: above };
    else cardStyle = { left, top: Math.max(16, viewport.h - cardH - 16) };
  }

  return (
    <div className="fixed inset-0 z-[10001] font-sans" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {/* dimmed backdrop with a spotlight hole around the target */}
      {rect ? (
        <motion.div
          className="fixed rounded-xl pointer-events-none"
          initial={false}
          animate={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
          }}
          transition={{ type: "spring", stiffness: 260, damping: 30 }}
          style={{ boxShadow: "0 0 0 9999px rgba(0,0,0,0.65), 0 0 0 2px #4665ED, 0 0 24px 4px rgba(70,101,237,0.6)" }}
        />
      ) : (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-[2px]" />
      )}
      {/* block clicks on the page while the tour is open */}
      <div className="fixed inset-0" onClick={(e) => e.stopPropagation()} />

      <motion.div
        ref={cardRef}
        className="fixed rounded-2xl border border-white/20 bg-[#0d1530] p-5 shadow-2xl text-white"
        style={{ width: cardW }}
        initial={false}
        animate={cardStyle}
        transition={{ type: "spring", stiffness: 260, damping: 30 }}
      >
        <button
          onClick={close}
          className="absolute top-3 right-3 p-1 rounded-full cursor-pointer hover:bg-white/10"
          aria-label="Close tour"
        >
          <X className="w-4 h-4 text-white/70" />
        </button>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
          >
            <div className="text-xs text-blue-200/80 mb-1">
              Step {step + 1} of {STEPS.length}
              {current.path !== "/" && <span className="text-white/40"> · {current.path.replace(/\//g, " ").trim()}</span>}
            </div>
            <h2 id="tour-title" className="text-lg font-semibold mb-2 pr-6">
              {current.title}
            </h2>
            <p className="text-white/75 text-sm leading-relaxed">
              {!onPage || waiting ? <span className="text-white/50">Opening the page…</span> : current.body}
            </p>
          </motion.div>
        </AnimatePresence>

        <div className="flex items-center gap-1 my-4" aria-hidden="true">
          {STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${i === step ? "w-5 bg-[#4665ED]" : "w-1.5 bg-white/25"}`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-3">
          <button onClick={close} className="text-sm text-white/60 hover:text-white cursor-pointer">
            Skip tour
          </button>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                onClick={() => setStep(step - 1)}
                className="px-3 py-1.5 rounded-lg text-sm cursor-pointer bg-white/10 hover:bg-white/20"
              >
                Back
              </button>
            )}
            <button
              onClick={() => (isLast ? close() : setStep(step + 1))}
              className="px-4 py-1.5 rounded-lg text-sm font-medium cursor-pointer bg-gradient-to-r from-[#4665ED] to-blue-500 hover:opacity-90"
            >
              {isLast ? "Start the demo" : "Next"}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
