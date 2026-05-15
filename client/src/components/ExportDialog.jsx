import { useState, useCallback } from "react";
import { X, Image, FileText, Printer, Scissors, Download, Lock } from "lucide-react";
import { extractPages } from "../utils/pdfOperations";

function parsePageRange(rangeStr, totalPages) {
  const indices = new Set();
  const parts = rangeStr.split(",").map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Math.max(1, parseInt(rangeMatch[1], 10));
      const end = Math.min(totalPages, parseInt(rangeMatch[2], 10));
      for (let i = start; i <= end; i++) indices.add(i - 1);
    } else {
      const num = parseInt(part, 10);
      if (num >= 1 && num <= totalPages) indices.add(num - 1);
    }
  }
  return Array.from(indices).sort((a, b) => a - b);
}

export default function ExportDialog({ isOpen, onClose, onExportImage, onExportPdf, currentPage, totalPages, pdfData }) {
  const [format, setFormat] = useState("png");
  const [pageRange, setPageRange] = useState("current");
  const [customRange, setCustomRange] = useState("");
  const [batchExporting, setBatchExporting] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [includeAnnotations, setIncludeAnnotations] = useState(true);
  const [includeFormData, setIncludeFormData] = useState(true);
  const [passwordEnabled, setPasswordEnabled] = useState(false);
  const [password, setPassword] = useState("");

  if (!isOpen) return null;

  const handleExport = () => {
    if (format === "pdf") {
      onExportPdf({ password: passwordEnabled && password ? password : null });
    } else {
      onExportImage(format, pageRange === "current" ? currentPage : null);
    }
    onClose();
  };

  const handleExtractPages = async () => {
    if (!customRange.trim() || !pdfData) return;
    const pageIndices = parsePageRange(customRange, totalPages);
    if (pageIndices.length === 0) return;
    try {
      const newPdfBytes = await extractPages(pdfData, pageIndices);
      const blob = new Blob([newPdfBytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `exported-pages-${customRange.replace(/\s/g, "")}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onClose();
    } catch (err) {
      console.error("Failed to extract pages:", err);
    }
  };

  const handleBatchExportImages = async () => {
    if (!onExportImage) return;
    setBatchExporting(true);
    setBatchProgress(0);
    for (let i = 1; i <= totalPages; i++) {
      onExportImage(format === "pdf" ? "png" : format, i);
      setBatchProgress(i);
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    setBatchExporting(false);
    onClose();
  };

  const handlePrint = () => {
    window.print();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-96 max-h-[85vh] overflow-y-auto rounded-xl border theme-border-strong theme-surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold theme-text">Export</h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text"><X className="h-4 w-4" /></button>
        </div>

        {/* Original export section */}
        <div className="mb-3 space-y-2">
          <label className="text-[11px] theme-text-2">Format</label>
          <div className="flex gap-2">
            {["png", "jpg", "pdf"].map((f) => (
              <button key={f} onClick={() => setFormat(f)} className={`flex items-center gap-1 rounded px-3 py-1.5 text-xs ${format === f ? "bg-blue-600 text-white" : "theme-surface-2 theme-text-2"}`}>
                {f === "pdf" ? <FileText className="h-3 w-3" /> : <Image className="h-3 w-3" />}
                {f.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        {format !== "pdf" && (
          <div className="mb-4 space-y-2">
            <label className="text-[11px] theme-text-2">Pages</label>
            <div className="flex gap-2">
              <button onClick={() => setPageRange("current")} className={`rounded px-3 py-1 text-xs ${pageRange === "current" ? "bg-blue-600 text-white" : "theme-surface-2 theme-text-2"}`}>Current ({currentPage})</button>
              <button onClick={() => setPageRange("all")} className={`rounded px-3 py-1 text-xs ${pageRange === "all" ? "bg-blue-600 text-white" : "theme-surface-2 theme-text-2"}`}>All ({totalPages})</button>
            </div>
          </div>
        )}
        {format === "pdf" && (
          <div className="mb-4 space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="export-password-enable"
                checked={passwordEnabled}
                onChange={(e) => setPasswordEnabled(e.target.checked)}
                className="h-3.5 w-3.5 rounded border theme-border-strong accent-blue-600"
              />
              <label htmlFor="export-password-enable" className="text-xs theme-text-2 flex items-center gap-1">
                <Lock className="h-3 w-3" />
                Password Protection
              </label>
            </div>
            {passwordEnabled && (
              <>
                <input
                  type="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded border theme-border-strong theme-surface-2 px-3 py-1.5 text-xs theme-text placeholder:theme-text-muted focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <p className="text-[10px] theme-text-muted">Note: Password protection requires server-side processing and is not yet fully supported in-browser.</p>
              </>
            )}
          </div>
        )}
        <button onClick={handleExport} className="w-full rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500">Export</button>

        {/* Divider */}
        <div className="my-4 border-t theme-border-strong" />

        {/* Export selected pages as PDF */}
        <div className="mb-4 space-y-2">
          <div className="flex items-center gap-2 mb-1">
            <Scissors className="h-3.5 w-3.5 theme-text-muted" />
            <label className="text-[11px] font-medium theme-text">Export Selected Pages as PDF</label>
          </div>
          <input
            type="text"
            value={customRange}
            onChange={(e) => setCustomRange(e.target.value)}
            placeholder="e.g. 1-3, 5, 7-9"
            className="w-full rounded border theme-border-strong theme-surface-2 px-3 py-1.5 text-xs theme-text placeholder:theme-text-muted focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <p className="text-[10px] theme-text-muted">Enter page numbers or ranges separated by commas</p>
          <button
            onClick={handleExtractPages}
            disabled={!customRange.trim()}
            className="w-full rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
          >
            <FileText className="h-3 w-3" />
            Extract Pages
          </button>
        </div>

        {/* Divider */}
        <div className="my-4 border-t theme-border-strong" />

        {/* Batch export all pages as images */}
        <div className="mb-4 space-y-2">
          <div className="flex items-center gap-2 mb-1">
            <Download className="h-3.5 w-3.5 theme-text-muted" />
            <label className="text-[11px] font-medium theme-text">Export All Pages as Images</label>
          </div>
          <p className="text-[10px] theme-text-muted">Downloads each page as a separate {format === "pdf" ? "PNG" : format.toUpperCase()} file</p>
          {batchExporting && (
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full theme-surface-2 overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-200"
                  style={{ width: `${(batchProgress / totalPages) * 100}%` }}
                />
              </div>
              <p className="text-[10px] theme-text-muted text-center">{batchProgress} / {totalPages} pages</p>
            </div>
          )}
          <button
            onClick={handleBatchExportImages}
            disabled={batchExporting}
            className="w-full rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
          >
            <Image className="h-3 w-3" />
            {batchExporting ? "Exporting..." : `Export All ${totalPages} Pages`}
          </button>
        </div>

        {/* Divider */}
        <div className="my-4 border-t theme-border-strong" />

        {/* Print options */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 mb-1">
            <Printer className="h-3.5 w-3.5 theme-text-muted" />
            <label className="text-[11px] font-medium theme-text">Print</label>
          </div>
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAnnotations}
                onChange={(e) => setIncludeAnnotations(e.target.checked)}
                className="h-3.5 w-3.5 rounded border theme-border-strong accent-blue-600"
              />
              <span className="text-xs theme-text-2">Include annotations</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeFormData}
                onChange={(e) => setIncludeFormData(e.target.checked)}
                className="h-3.5 w-3.5 rounded border theme-border-strong accent-blue-600"
              />
              <span className="text-xs theme-text-2">Include form data</span>
            </label>
          </div>
          <button
            onClick={handlePrint}
            className="w-full rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500 flex items-center justify-center gap-1.5"
          >
            <Printer className="h-3 w-3" />
            Print
          </button>
        </div>
      </div>
    </div>
  );
}
