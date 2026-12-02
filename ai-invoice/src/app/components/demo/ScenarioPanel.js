"use client";
// Guided demo UI for the upload page: scenario chips (instead of the file drop
// zone), the step-by-step "AI is working" indicator, and the extraction result.
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, CheckCircle2, FileSearch, RotateCcw, Building2, Lock } from "lucide-react";
import { scenarios, getUsedScenarioIds, clearUsedScenarios } from "@/demo/scenarios";
import { openDocumentViewer } from "./DocumentViewer";
import { DEMO_CHANGED_EVENT } from "@/demo/store";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// ---------------------------------------------------------------------------
// Scenario chips
// ---------------------------------------------------------------------------
export function ScenarioPicker({ kind, onPick, disabled }) {
  const [used, setUsed] = useState([]);

  useEffect(() => {
    const refresh = () => setUsed(getUsedScenarioIds());
    refresh();
    window.addEventListener(DEMO_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(DEMO_CHANGED_EVENT, refresh);
  }, []);

  const ofKind = scenarios.filter((s) => s.kind === kind);
  const unused = ofKind.filter((s) => !used.includes(s.id));
  const shown = unused.length > 0 ? unused : ofKind;
  const allUsed = unused.length === 0;

  return (
    <div data-tour="scenario-picker" className="border-2 border-dashed border-white/20 rounded-xl p-6 sm:p-8">
      <div className="flex flex-col items-center text-center gap-2 mb-5">
        <div className="p-3 rounded-full bg-white/10">
          <Sparkles className="w-8 h-8 text-[#1c7aff]" />
        </div>
        <h3 className="text-xl font-medium text-white">
          {allUsed ? "You have tried every sample. Run one again:" : "Pick a sample document to process"}
        </h3>
        <p className="text-white/60 text-sm max-w-xl">
          Each sample is a real file from this project. The company is selected for you, because the AI reads every
          document from that company&apos;s point of view.
        </p>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        {shown.map((s) => (
          <motion.button
            key={s.id}
            onClick={() => !disabled && onPick(s)}
            disabled={disabled}
            whileHover={disabled ? {} : { scale: 1.03 }}
            whileTap={disabled ? {} : { scale: 0.97 }}
            className="text-left px-4 py-3 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 hover:border-[#4665ED]/70 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 transition-colors max-w-xs"
          >
            <div className="text-white font-medium text-sm">{s.label}</div>
            <div className="text-white/60 text-xs mt-1 flex items-center gap-1">
              <Building2 className="w-3 h-3 shrink-0" /> {s.company}
            </div>
            <div className="text-white/40 text-xs mt-0.5 truncate">{s.file.name}</div>
          </motion.button>
        ))}
      </div>

      {used.some((id) => ofKind.some((s) => s.id === id)) && (
        <div className="flex justify-center mt-5">
          <button
            onClick={() => {
              clearUsedScenarios();
              setUsed([]);
            }}
            className="inline-flex items-center gap-1.5 text-sm text-white/60 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Show all samples again
          </button>
        </div>
      )}

      <div className="mt-6 relative">
        <Lock className="w-4 h-4 text-white/30 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          disabled
          aria-label="File upload (disabled in demo mode)"
          placeholder="Demo mode: pick one of the sample documents above. Uploading your own files is turned off."
          className="w-full pl-9 pr-3 py-2.5 rounded-3xl border border-white/10 bg-white/5 text-sm text-white/50 placeholder-white/40 cursor-not-allowed"
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step-by-step progress with a typing indicator
// ---------------------------------------------------------------------------
export function DemoProcessingSteps({ steps, progress }) {
  const current = Math.min(steps.length - 1, Math.floor((progress / 100) * steps.length));
  return (
    <div className="mt-4 space-y-2" aria-live="polite">
      {steps.slice(0, current + 1).map((step, i) => (
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 text-sm"
        >
          {i < current || progress >= 100 ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <TypingDots />
          )}
          <span className={i < current ? "text-white/50" : "text-white/90"}>{step}</span>
        </motion.div>
      ))}
    </div>
  );
}

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-0.5 w-4 shrink-0" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="w-1 h-1 rounded-full bg-blue-300"
          animate={{ opacity: [0.25, 1, 0.25] }}
          transition={{ duration: 1, repeat: Infinity, delay: i * 0.18 }}
        />
      ))}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Result: typed explanation + extracted fields + "View source"
// ---------------------------------------------------------------------------
function useTypewriter(text, speed = 14) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    if (!text) return;
    if (prefersReducedMotion()) {
      setShown(text);
      return;
    }
    setShown("");
    let i = 0;
    const id = setInterval(() => {
      i += 2;
      setShown(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, speed);
    return () => clearInterval(id);
  }, [text, speed]);
  return shown;
}

const money = (value, currency) => {
  if (value === null || value === undefined || value === "") return "-";
  const n = Number(value);
  if (Number.isNaN(n)) return `${currency || ""} ${value}`;
  return `${currency || ""} ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`.trim();
};
const day = (v) => (v ? String(v).slice(0, 10) : "-");

function Field({ label, value }) {
  return (
    <div>
      <div className="text-white/50 text-xs">{label}</div>
      <div className="text-white text-sm break-words">{value ?? "-"}</div>
    </div>
  );
}

function InvoiceResult({ doc }) {
  const party = doc.class_type === "SalesInvoice" ? ["Client", doc.client_name?.name] : ["Vendor", doc.firm_name?.name];
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
        <Field label="Document type" value={doc.class_type} />
        <Field label={party[0]} value={party[1]} />
        <Field label="Invoice number" value={doc.invoice_number} />
        <Field label="Invoice date" value={day(doc.invoice_date)} />
        <Field label="Due date" value={day(doc.due_date)} />
        <Field label="Total invoice" value={money(doc.total_invoice, doc.currency)} />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-white/50 text-xs">
            <tr>
              <th className="py-1.5 pr-3 font-normal">Item</th>
              <th className="py-1.5 pr-3 font-normal text-right">Qty</th>
              <th className="py-1.5 font-normal text-right">Unit price</th>
            </tr>
          </thead>
          <tbody className="text-white/90">
            {(doc.items || []).map((item, i) => (
              <tr key={i} className="border-t border-white/10">
                <td className="py-1.5 pr-3">{item.item_name}</td>
                <td className="py-1.5 pr-3 text-right">
                  {item.item_qty} {item.item_unit || ""}
                </td>
                <td className="py-1.5 text-right whitespace-nowrap">{money(item.unit_item_price, doc.currency)}</td>
              </tr>
            ))}
            {(doc.tax || []).map((t, i) => (
              <tr key={`tax-${i}`} className="border-t border-white/10 text-white/70">
                <td className="py-1.5 pr-3" colSpan={2}>{t.tax_type}</td>
                <td className="py-1.5 text-right whitespace-nowrap">{money(t.tax_amount, doc.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function BankStatementResult({ doc }) {
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
        <Field label="Document type" value={doc.class_type} />
        <Field label="Account holder" value={doc.account_holder} />
        <Field label="Account number" value={doc.account_number} />
        <Field label="Period" value={`${day(doc.statement_period_start)} → ${day(doc.statement_period_end)}`} />
        <Field label="Opening balance" value={money(doc.opening_balance, doc.currency)} />
        <Field label="Closing balance" value={money(doc.closing_balance, doc.currency)} />
      </div>
      <div className="overflow-x-auto max-h-64">
        <table className="w-full text-sm text-left">
          <thead className="text-white/50 text-xs">
            <tr>
              <th className="py-1.5 pr-3 font-normal">Date</th>
              <th className="py-1.5 pr-3 font-normal">Description</th>
              <th className="py-1.5 pr-3 font-normal text-right">Debit</th>
              <th className="py-1.5 pr-3 font-normal text-right">Credit</th>
              <th className="py-1.5 font-normal text-right">Balance</th>
            </tr>
          </thead>
          <tbody className="text-white/90">
            {(doc.transactions || []).map((t, i) => (
              <tr key={i} className="border-t border-white/10">
                <td className="py-1.5 pr-3 whitespace-nowrap">{day(t.date)}</td>
                <td className="py-1.5 pr-3">{t.description}</td>
                <td className="py-1.5 pr-3 text-right">{t.debit ?? ""}</td>
                <td className="py-1.5 pr-3 text-right">{t.credit ?? ""}</td>
                <td className="py-1.5 text-right">{t.balance}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function TransactionsResult({ scenario }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="text-white/50 text-xs">
          <tr>
            <th className="py-1.5 pr-3 font-normal">Row</th>
            <th className="py-1.5 pr-3 font-normal">Description</th>
            <th className="py-1.5 pr-3 font-normal text-right">Amount</th>
            <th className="py-1.5 pr-3 font-normal">Reference</th>
            <th className="py-1.5 font-normal">Classified as</th>
          </tr>
        </thead>
        <tbody className="text-white/90">
          {scenario.result.map((t) => (
            <tr key={t.row} className="border-t border-white/10">
              <td className="py-1.5 pr-3 text-white/50">{t.row}</td>
              <td className="py-1.5 pr-3">{t.trans_desc}</td>
              <td className="py-1.5 pr-3 text-right whitespace-nowrap">{money(t.payment, t.currency)}</td>
              <td className="py-1.5 pr-3 whitespace-nowrap">{t.ref_number}</td>
              <td className="py-1.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-xs whitespace-nowrap ${
                    t.class_type === "SalesInvoice" ? "bg-blue-500/20 text-blue-300" : "bg-green-500/20 text-green-300"
                  }`}
                >
                  {t.class_type}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ScenarioResult({ scenario }) {
  const typed = useTypewriter(scenario?.explanation);
  if (!scenario) return null;
  const done = typed.length >= scenario.explanation.length;
  const source = scenario.source;

  return (
    <motion.div
      className="w-full max-w-3xl mb-6 rounded-xl border border-white/20 bg-white/5 p-4 sm:p-5 text-left"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
    >
      <div className="flex items-start gap-3 mb-4">
        <div className="p-2 rounded-full bg-[#4665ED]/30 shrink-0">
          <Sparkles className="w-4 h-4 text-blue-200" />
        </div>
        <div className="min-w-0">
          <div className="text-white/50 text-xs mb-1">
            AI result for <span className="text-white/80">{scenario.company}</span>
          </div>
          <p className="text-white/90 text-sm leading-relaxed">
            {typed}
            {!done && <span className="inline-block w-1.5 h-4 ml-0.5 align-middle bg-white/70 animate-pulse" />}
          </p>
        </div>
      </div>

      <AnimatePresence>
        {done && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            {scenario.kind === "transactions" ? (
              <TransactionsResult scenario={scenario} />
            ) : (
              scenario.result.map((doc, i) =>
                doc.class_type === "BankStatement" ? (
                  <BankStatementResult key={i} doc={doc} />
                ) : (
                  <InvoiceResult key={i} doc={doc} />
                )
              )
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3 border-t border-white/10">
              <span className="text-white/50 text-xs">
                Source: {source.title}
                {source.sheet ? `, ${source.sheet}` : `, page ${source.page}`}
              </span>
              <button
                onClick={() => openDocumentViewer(source)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm cursor-pointer bg-[#4665ED]/30 hover:bg-[#4665ED]/50 text-white"
              >
                <FileSearch className="w-4 h-4" /> View source
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
