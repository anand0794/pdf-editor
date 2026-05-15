import { useState } from "react";
import { Stamp, X } from "lucide-react";

const PRESET_STAMPS = [
  { label: "APPROVED", color: "#16a34a", bg: "rgba(22,163,74,0.1)" },
  { label: "REJECTED", color: "#dc2626", bg: "rgba(220,38,38,0.1)" },
  { label: "DRAFT", color: "#ca8a04", bg: "rgba(202,138,4,0.1)" },
  { label: "CONFIDENTIAL", color: "#dc2626", bg: "rgba(220,38,38,0.1)" },
  { label: "FINAL", color: "#2563eb", bg: "rgba(37,99,235,0.1)" },
  { label: "COPY", color: "#6b7280", bg: "rgba(107,114,128,0.1)" },
  { label: "VOID", color: "#dc2626", bg: "rgba(220,38,38,0.1)" },
  { label: "RECEIVED", color: "#16a34a", bg: "rgba(22,163,74,0.1)" },
];

export default function StampLibrary({ isOpen, onClose, onStamp }) {
  const [custom, setCustom] = useState("");

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-80 rounded-xl border theme-border-strong theme-surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold theme-text"><Stamp className="h-4 w-4" /> Stamp Library</h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text"><X className="h-4 w-4" /></button>
        </div>
        <div className="grid grid-cols-2 gap-2 mb-3">
          {PRESET_STAMPS.map((s) => (
            <button key={s.label} onClick={() => { onStamp(s); onClose(); }}
              className="rounded-lg border-2 px-3 py-2 text-xs font-bold transition-colors hover:scale-105"
              style={{ borderColor: s.color, color: s.color, backgroundColor: s.bg }}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Custom stamp..."
            className="flex-1 rounded theme-surface-2 px-2 py-1.5 text-xs theme-text outline-none" />
          <button onClick={() => { if (custom) { onStamp({ label: custom.toUpperCase(), color: "#6b7280", bg: "rgba(107,114,128,0.1)" }); onClose(); } }}
            className="rounded bg-blue-600 px-3 py-1.5 text-xs text-white hover:bg-blue-500">Add</button>
        </div>
      </div>
    </div>
  );
}
