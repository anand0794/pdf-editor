import { useState, useRef } from "react";
import { X, GitCompare, Upload } from "lucide-react";
import { comparePdfs } from "../utils/pdfAdvanced";

export default function CompareDialog({ isOpen, onClose, currentPdfData }) {
  const [compareResult, setCompareResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef(null);

  if (!isOpen) return null;

  const handleFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f || !currentPdfData) return;
    setLoading(true);
    const buf = await f.arrayBuffer();
    const result = await comparePdfs(currentPdfData, new Uint8Array(buf));
    setCompareResult({ name: f.name, ...result });
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-96 rounded-xl border theme-border-strong theme-surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold theme-text"><GitCompare className="h-4 w-4" /> Compare PDFs</h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text"><X className="h-4 w-4" /></button>
        </div>
        <input ref={fileRef} type="file" accept=".pdf" onChange={handleFile} className="hidden" />
        <button onClick={() => fileRef.current?.click()} disabled={loading}
          className="mb-4 flex w-full items-center justify-center gap-2 rounded theme-surface-2 py-3 text-xs theme-text theme-hover disabled:opacity-50">
          <Upload className="h-4 w-4" /> {loading ? "Comparing..." : "Upload PDF to compare"}
        </button>
        {compareResult && (
          <div className="space-y-2 rounded border theme-border p-3">
            <h4 className="text-xs font-medium theme-text">Comparison: Current vs {compareResult.name}</h4>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <span className="theme-text-muted">Metric</span><span className="theme-text-muted">Current</span><span className="theme-text-muted">Uploaded</span>
              <span className="theme-text-2">Pages</span><span className="theme-text">{compareResult.doc1Pages}</span><span className="theme-text">{compareResult.doc2Pages}</span>
              <span className="theme-text-2">Size</span><span className="theme-text">{(compareResult.doc1Size / 1024).toFixed(1)}KB</span><span className="theme-text">{(compareResult.doc2Size / 1024).toFixed(1)}KB</span>
            </div>
            <div className="mt-2 text-xs">
              {compareResult.pageDiff !== 0 && <p className={`${compareResult.pageDiff > 0 ? "text-green-400" : "text-red-400"}`}>Page difference: {compareResult.pageDiff > 0 ? "+" : ""}{compareResult.pageDiff}</p>}
              {compareResult.pageDiff === 0 && <p className="theme-text-2">Same page count</p>}
              <p className={`${compareResult.sizeDiff > 0 ? "text-yellow-400" : "text-green-400"}`}>Size difference: {compareResult.sizeDiff > 0 ? "+" : ""}{(compareResult.sizeDiff / 1024).toFixed(1)}KB</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
