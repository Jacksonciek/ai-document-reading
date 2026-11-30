"use client";
// Viewer for the bundled sample documents. Opened from anywhere with
// openDocumentViewer({ file, title, page }); mounted once in the root layout.
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, ExternalLink, FileText } from "lucide-react";
import { scenarios } from "@/demo/scenarios";

const OPEN_EVENT = "demo-open-document";

export function openDocumentViewer(source) {
  if (!source?.file) return;
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: source }));
}

const extOf = (file) => String(file).split("?")[0].split("#")[0].split(".").pop().toLowerCase();

function SheetPreview({ file }) {
  const sheet = scenarios.find((s) => s.source.file === file && s.sheet)?.sheet;
  if (!sheet) {
    return <p className="text-white/70 p-6">This spreadsheet has no preview. Use “Open file” to download it.</p>;
  }
  return (
    <div className="overflow-auto p-4">
      <table className="w-full text-sm text-left text-white/90 border-collapse">
        <thead>
          <tr>
            <th className="px-3 py-2 border border-white/20 bg-white/10 text-white/60">#</th>
            {sheet.columns.map((c) => (
              <th key={c} className="px-3 py-2 border border-white/20 bg-white/10 font-semibold">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sheet.rows.map((row, i) => (
            <tr key={i}>
              <td className="px-3 py-2 border border-white/10 text-white/50">{i + 2}</td>
              {row.map((cell, j) => (
                <td key={j} className="px-3 py-2 border border-white/10">{cell ?? ""}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DocumentViewerHost() {
  const [source, setSource] = useState(null);

  useEffect(() => {
    const onOpen = (e) => setSource(e.detail);
    const onKey = (e) => e.key === "Escape" && setSource(null);
    window.addEventListener(OPEN_EVENT, onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN_EVENT, onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const ext = source ? extOf(source.file) : "";
  const page = source?.page || 1;
  const title = source?.title || (source ? String(source.file).split("/").pop() : "");

  return (
    <AnimatePresence>
      {source && (
        <motion.div
          className="fixed inset-0 z-[10000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setSource(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Source document ${title}`}
        >
          <motion.div
            className="w-full max-w-4xl h-[85vh] flex flex-col rounded-xl border border-white/20 bg-[#0d1530] shadow-2xl overflow-hidden"
            initial={{ scale: 0.96, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 12 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-5 h-5 text-[#4665ED] shrink-0" />
                <span className="text-white font-medium truncate">{title}</span>
                <span className="text-white/50 text-sm shrink-0">· page {page}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={source.file}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-sm text-white/70 hover:text-white px-2 py-1 rounded-lg hover:bg-white/10"
                >
                  <ExternalLink className="w-4 h-4" /> Open file
                </a>
                <button
                  onClick={() => setSource(null)}
                  className="p-1 rounded-full cursor-pointer hover:bg-white/10"
                  aria-label="Close viewer"
                >
                  <X className="w-5 h-5 text-white/80" />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 bg-white/5">
              {ext === "pdf" && (
                <iframe title={title} src={`${source.file}#page=${page}`} className="w-full h-full bg-white" />
              )}
              {["png", "jpg", "jpeg", "webp"].includes(ext) && (
                <div className="w-full h-full overflow-auto flex items-start justify-center p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={source.file} alt={title} className="max-w-full h-auto rounded-lg bg-white" />
                </div>
              )}
              {["xlsx", "xls"].includes(ext) && <SheetPreview file={source.file} />}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
