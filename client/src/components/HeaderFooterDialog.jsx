import { useState } from "react";
import { X } from "lucide-react";

export default function HeaderFooterDialog({ isOpen, onClose, onApply, totalPages }) {
  const [headerLeft, setHeaderLeft] = useState("");
  const [headerCenter, setHeaderCenter] = useState("");
  const [headerRight, setHeaderRight] = useState("");
  const [footerLeft, setFooterLeft] = useState("");
  const [footerCenter, setFooterCenter] = useState("Page {page} of {total}");
  const [footerRight, setFooterRight] = useState("");
  const [hfFontSize, setHfFontSize] = useState(10);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-[420px] rounded-xl border theme-border-strong theme-surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold theme-text">Header & Footer</h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text"><X className="h-4 w-4" /></button>
        </div>
        <p className="mb-3 text-[10px] theme-text-muted">Use {"{page}"} for page number, {"{total}"} for total pages, {"{date}"} for current date.</p>
        <div className="space-y-3 mb-4">
          <div>
            <label className="text-[10px] font-medium theme-text-2">Header</label>
            <div className="mt-1 grid grid-cols-3 gap-1">
              <input value={headerLeft} onChange={(e) => setHeaderLeft(e.target.value)} placeholder="Left" className="rounded theme-surface-2 px-2 py-1 text-xs theme-text outline-none" />
              <input value={headerCenter} onChange={(e) => setHeaderCenter(e.target.value)} placeholder="Center" className="rounded theme-surface-2 px-2 py-1 text-xs theme-text outline-none text-center" />
              <input value={headerRight} onChange={(e) => setHeaderRight(e.target.value)} placeholder="Right" className="rounded theme-surface-2 px-2 py-1 text-xs theme-text outline-none text-right" />
            </div>
          </div>
          <div>
            <label className="text-[10px] font-medium theme-text-2">Footer</label>
            <div className="mt-1 grid grid-cols-3 gap-1">
              <input value={footerLeft} onChange={(e) => setFooterLeft(e.target.value)} placeholder="Left" className="rounded theme-surface-2 px-2 py-1 text-xs theme-text outline-none" />
              <input value={footerCenter} onChange={(e) => setFooterCenter(e.target.value)} placeholder="Center" className="rounded theme-surface-2 px-2 py-1 text-xs theme-text outline-none text-center" />
              <input value={footerRight} onChange={(e) => setFooterRight(e.target.value)} placeholder="Right" className="rounded theme-surface-2 px-2 py-1 text-xs theme-text outline-none text-right" />
            </div>
          </div>
          <label className="flex items-center justify-between text-[11px] theme-text-2">
            Font size: {hfFontSize}px
            <input type="range" min="6" max="16" value={hfFontSize} onChange={(e) => setHfFontSize(+e.target.value)} className="w-32" />
          </label>
        </div>
        <button onClick={() => { onApply({ headerLeft, headerCenter, headerRight, footerLeft, footerCenter, footerRight, fontSize: hfFontSize }); onClose(); }}
          className="w-full rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500">Apply to All Pages</button>
      </div>
    </div>
  );
}
