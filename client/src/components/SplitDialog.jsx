import { useState } from "react";
import { X, Scissors } from "lucide-react";

export default function SplitDialog({ isOpen, onClose, totalPages, onSplit }) {
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(totalPages);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-80 rounded-xl border theme-border-strong theme-surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold theme-text"><Scissors className="h-4 w-4" />Split PDF</h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text"><X className="h-4 w-4" /></button>
        </div>
        <p className="mb-3 text-[11px] theme-text-2">Extract pages {from}–{to} into a new PDF ({Math.max(0, to - from + 1)} pages)</p>
        <div className="flex gap-3 mb-4">
          <label className="flex-1">
            <span className="text-[10px] theme-text-muted">From page</span>
            <input type="number" min={1} max={totalPages} value={from} onChange={(e) => setFrom(Math.max(1, +e.target.value))} className="w-full rounded theme-surface-2 px-2 py-1.5 text-xs theme-text outline-none" />
          </label>
          <label className="flex-1">
            <span className="text-[10px] theme-text-muted">To page</span>
            <input type="number" min={1} max={totalPages} value={to} onChange={(e) => setTo(Math.min(totalPages, +e.target.value))} className="w-full rounded theme-surface-2 px-2 py-1.5 text-xs theme-text outline-none" />
          </label>
        </div>
        <button onClick={() => { onSplit(from - 1, to - 1); onClose(); }} disabled={from > to} className="w-full rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40">
          Extract & Download
        </button>
      </div>
    </div>
  );
}
