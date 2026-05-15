import { useState, useRef, useCallback } from "react";
import {
  X, Upload, Merge, Droplets, Hash, FileDown, Image, Trash2,
  Play, Download, Package, GripVertical, CheckCircle2, AlertCircle,
} from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import { mergePdfs, addWatermark, compressPdf } from "../utils/pdfOperations";
import { addPageNumbers } from "../utils/pdfAdvanced";

const OPERATIONS = [
  { id: "watermark", icon: Droplets, label: "Watermark", description: "Add text watermark to all pages" },
  { id: "pageNumbers", icon: Hash, label: "Page Numbers", description: "Add page numbers to all pages" },
  { id: "compress", icon: FileDown, label: "Compress", description: "Reduce file size" },
  { id: "merge", icon: Merge, label: "Merge All", description: "Combine all PDFs into one" },
  { id: "images", icon: Image, label: "Convert to Images", description: "Export pages as PNG images" },
];

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function BatchDialog({ isOpen, onClose }) {
  const [files, setFiles] = useState([]);
  const [operation, setOperation] = useState("watermark");
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0, fileName: "" });
  const [results, setResults] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef(null);

  // Operation configs
  const [watermarkText, setWatermarkText] = useState("DRAFT");
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.3);
  const [watermarkRotation, setWatermarkRotation] = useState(-45);
  const [watermarkFontSize, setWatermarkFontSize] = useState(48);
  const [pageNumPosition, setPageNumPosition] = useState("bottom-center");
  const [pageNumFormat, setPageNumFormat] = useState("page-of");
  const [pageNumFontSize, setPageNumFontSize] = useState(10);
  const [imageScale, setImageScale] = useState(2);

  if (!isOpen) return null;

  const readFile = (file) =>
    new Promise((resolve) => {
      const r = new FileReader();
      r.onload = (ev) => resolve({ name: file.name, size: file.size, data: new Uint8Array(ev.target.result) });
      r.readAsArrayBuffer(file);
    });

  const handleFiles = async (fileList) => {
    const fl = Array.from(fileList).filter((f) => f.type === "application/pdf" || f.name.endsWith(".pdf"));
    if (!fl.length) return;
    const loaded = await Promise.all(fl.map(readFile));
    setFiles((prev) => [...prev, ...loaded]);
    setResults([]);
  };

  const handleInputChange = (e) => {
    handleFiles(e.target.files);
    e.target.value = "";
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  };

  const removeFile = (idx) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
    setResults([]);
  };

  const download = (bytes, name, type = "application/pdf") => {
    const blob = new Blob([bytes], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const downloadAsZip = async () => {
    // Simple concatenated download for each result
    for (const r of results) {
      if (r.data) download(r.data, r.name, r.type || "application/pdf");
    }
  };

  const renderPageToImage = async (pdfData, pageNum, scale) => {
    const doc = await pdfjsLib.getDocument({ data: pdfData.slice() }).promise;
    const page = await doc.getPage(pageNum);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    await page.render({ canvasContext: ctx, viewport }).promise;
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png");
    });
  };

  const run = async () => {
    if (!files.length) return;
    setProcessing(true);
    setResults([]);
    const total = operation === "merge" ? 1 : files.length;
    setProgress({ current: 0, total, fileName: "" });

    try {
      if (operation === "merge") {
        setProgress({ current: 1, total: 1, fileName: "Merging all files..." });
        const bytes = await mergePdfs(files.map((f) => f.data));
        setResults([{ name: "merged.pdf", data: bytes, size: bytes.length, success: true }]);
      } else if (operation === "watermark") {
        const newResults = [];
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          setProgress({ current: i + 1, total: files.length, fileName: f.name });
          try {
            const bytes = await addWatermark(f.data, {
              text: watermarkText,
              opacity: watermarkOpacity,
              rotation: watermarkRotation,
              fontSize: watermarkFontSize,
            });
            newResults.push({ name: f.name.replace(".pdf", "-watermarked.pdf"), data: bytes, size: bytes.length, success: true });
          } catch (err) {
            newResults.push({ name: f.name, error: err.message, success: false });
          }
        }
        setResults(newResults);
      } else if (operation === "pageNumbers") {
        const newResults = [];
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          setProgress({ current: i + 1, total: files.length, fileName: f.name });
          try {
            const bytes = await addPageNumbers(f.data, {
              position: pageNumPosition,
              format: pageNumFormat,
              fontSize: pageNumFontSize,
            });
            newResults.push({ name: f.name.replace(".pdf", "-numbered.pdf"), data: bytes, size: bytes.length, success: true });
          } catch (err) {
            newResults.push({ name: f.name, error: err.message, success: false });
          }
        }
        setResults(newResults);
      } else if (operation === "compress") {
        const newResults = [];
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          setProgress({ current: i + 1, total: files.length, fileName: f.name });
          try {
            const bytes = await compressPdf(f.data);
            const savings = ((1 - bytes.length / f.data.length) * 100).toFixed(1);
            newResults.push({
              name: f.name.replace(".pdf", "-compressed.pdf"),
              data: bytes,
              size: bytes.length,
              originalSize: f.data.length,
              savings,
              success: true,
            });
          } catch (err) {
            newResults.push({ name: f.name, error: err.message, success: false });
          }
        }
        setResults(newResults);
      } else if (operation === "images") {
        const newResults = [];
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          setProgress({ current: i + 1, total: files.length, fileName: f.name });
          try {
            const { PDFDocument } = await import("pdf-lib");
            const doc = await PDFDocument.load(f.data);
            const pageCount = doc.getPageCount();
            for (let p = 1; p <= pageCount; p++) {
              const blob = await renderPageToImage(f.data, p, imageScale);
              const arr = new Uint8Array(await blob.arrayBuffer());
              newResults.push({
                name: f.name.replace(".pdf", `-page${p}.png`),
                data: arr,
                size: arr.length,
                type: "image/png",
                success: true,
              });
            }
          } catch (err) {
            newResults.push({ name: f.name, error: err.message, success: false });
          }
        }
        setResults(newResults);
      }
    } finally {
      setProcessing(false);
      setProgress({ current: 0, total: 0, fileName: "" });
    }
  };

  const progressPercent = progress.total > 0 ? (progress.current / progress.total) * 100 : 0;
  const successCount = results.filter((r) => r.success).length;

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog-card w-[560px] max-h-[85vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold theme-text">
            <Package className="h-4 w-4" style={{ color: "var(--accent)" }} />
            Batch Processing
          </h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 -mr-2 pr-2">
          {/* Drop zone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            className={`mb-4 rounded-lg border-2 border-dashed p-4 text-center transition-colors cursor-pointer ${
              dragOver ? "border-blue-500 bg-blue-500/5" : ""
            }`}
            style={{ borderColor: dragOver ? undefined : "var(--border-strong)" }}
            onClick={() => inputRef.current?.click()}
          >
            <input ref={inputRef} type="file" accept=".pdf" multiple onChange={handleInputChange} className="hidden" />
            <Upload className="h-6 w-6 mx-auto mb-2 theme-text-muted" />
            <p className="text-xs theme-text-2">
              {files.length > 0
                ? `${files.length} file(s) loaded. Drop more or click to add.`
                : "Drag & drop PDF files here, or click to browse"}
            </p>
            <p className="text-[10px] theme-text-muted mt-1">Supports multiple PDF files</p>
          </div>

          {/* File list */}
          {files.length > 0 && (
            <div className="mb-4 max-h-32 overflow-y-auto rounded-lg border p-2 space-y-1" style={{ borderColor: "var(--border)" }}>
              {files.map((f, i) => (
                <div key={i} className="flex items-center gap-2 rounded px-2 py-1 theme-hover">
                  <GripVertical className="h-3 w-3 theme-text-muted shrink-0" />
                  <span className="flex-1 truncate text-[11px] theme-text-2">{f.name}</span>
                  <span className="text-[10px] theme-text-muted shrink-0">{formatSize(f.size)}</span>
                  <button onClick={() => removeFile(i)} className="text-red-500 hover:text-red-400 shrink-0">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Operation selector */}
          <div className="mb-4">
            <label className="text-[11px] font-medium theme-text-2 mb-2 block">Operation</label>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {OPERATIONS.map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  onClick={() => { setOperation(id); setResults([]); }}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs transition-colors ${
                    operation === id ? "bg-blue-600 text-white" : "theme-surface-2 theme-text-2 theme-hover"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
            <p className="text-[10px] theme-text-muted mt-1.5">
              {OPERATIONS.find((o) => o.id === operation)?.description}
            </p>
          </div>

          {/* Operation config */}
          <div className="mb-4 rounded-lg p-3 space-y-2.5" style={{ background: "var(--bg-surface-2)" }}>
            <label className="text-[11px] font-medium theme-text-2 block">Options</label>

            {operation === "watermark" && (
              <>
                <div>
                  <label className="text-[10px] theme-text-muted block mb-1">Text</label>
                  <input
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    className="w-full rounded px-3 py-1.5 text-xs theme-text outline-none border"
                    style={{ background: "var(--bg-input)", borderColor: "var(--border)" }}
                    placeholder="Watermark text..."
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-[10px] theme-text-muted">
                    Opacity: {Math.round(watermarkOpacity * 100)}%
                    <input type="range" min="0.05" max="1" step="0.05" value={watermarkOpacity}
                      onChange={(e) => setWatermarkOpacity(+e.target.value)} className="w-full mt-0.5" />
                  </label>
                  <label className="text-[10px] theme-text-muted">
                    Rotation: {watermarkRotation}deg
                    <input type="range" min="-90" max="90" step="5" value={watermarkRotation}
                      onChange={(e) => setWatermarkRotation(+e.target.value)} className="w-full mt-0.5" />
                  </label>
                  <label className="text-[10px] theme-text-muted">
                    Size: {watermarkFontSize}px
                    <input type="range" min="12" max="120" step="4" value={watermarkFontSize}
                      onChange={(e) => setWatermarkFontSize(+e.target.value)} className="w-full mt-0.5" />
                  </label>
                </div>
              </>
            )}

            {operation === "pageNumbers" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] theme-text-muted block mb-1">Position</label>
                  <select
                    value={pageNumPosition}
                    onChange={(e) => setPageNumPosition(e.target.value)}
                    className="w-full rounded px-2 py-1.5 text-xs theme-text outline-none border"
                    style={{ background: "var(--bg-input)", borderColor: "var(--border)" }}
                  >
                    <option value="bottom-center">Bottom Center</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="bottom-right">Bottom Right</option>
                    <option value="top-center">Top Center</option>
                    <option value="top-left">Top Left</option>
                    <option value="top-right">Top Right</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] theme-text-muted block mb-1">Format</label>
                  <select
                    value={pageNumFormat}
                    onChange={(e) => setPageNumFormat(e.target.value)}
                    className="w-full rounded px-2 py-1.5 text-xs theme-text outline-none border"
                    style={{ background: "var(--bg-input)", borderColor: "var(--border)" }}
                  >
                    <option value="1">1, 2, 3...</option>
                    <option value="01">01, 02, 03...</option>
                    <option value="001">001, 002, 003...</option>
                    <option value="page-of">Page X of Y</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] theme-text-muted block mb-1">Font Size: {pageNumFontSize}px</label>
                  <input type="range" min="6" max="24" step="1" value={pageNumFontSize}
                    onChange={(e) => setPageNumFontSize(+e.target.value)} className="w-full" />
                </div>
              </div>
            )}

            {operation === "compress" && (
              <p className="text-[11px] theme-text-2">
                Files will be compressed using object streams. Results vary by PDF content.
              </p>
            )}

            {operation === "merge" && (
              <p className="text-[11px] theme-text-2">
                All files will be merged in the order shown above into a single PDF document.
              </p>
            )}

            {operation === "images" && (
              <div>
                <label className="text-[10px] theme-text-muted block mb-1">Scale Factor: {imageScale}x</label>
                <input type="range" min="1" max="4" step="0.5" value={imageScale}
                  onChange={(e) => setImageScale(+e.target.value)} className="w-full" />
                <p className="text-[10px] theme-text-muted mt-1">Higher scale = better quality but larger file size.</p>
              </div>
            )}
          </div>

          {/* Progress */}
          {processing && (
            <div className="mb-4 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="theme-text-2 truncate">{progress.fileName}</span>
                <span className="theme-text-muted">{progress.current}/{progress.total}</span>
              </div>
              <div className="h-2 w-full rounded-full overflow-hidden" style={{ background: "var(--bg-hover)" }}>
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}

          {/* Results */}
          {results.length > 0 && (
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium theme-text">
                  Results ({successCount}/{results.length} successful)
                </span>
                {successCount > 1 && (
                  <button
                    onClick={downloadAsZip}
                    className="flex items-center gap-1 rounded px-2 py-1 text-[10px] theme-surface-2 theme-text-2 theme-hover"
                  >
                    <Download className="h-3 w-3" /> Download All
                  </button>
                )}
              </div>
              <div className="max-h-40 overflow-y-auto rounded-lg border p-2 space-y-1" style={{ borderColor: "var(--border)" }}>
                {results.map((r, i) => (
                  <div key={i} className="flex items-center gap-2 rounded px-2 py-1.5 theme-hover">
                    {r.success ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 text-red-500 shrink-0" />
                    )}
                    <span className="flex-1 truncate text-[11px] theme-text-2">{r.name}</span>
                    {r.success && r.savings && (
                      <span className="text-[10px] text-green-500 shrink-0">-{r.savings}%</span>
                    )}
                    {r.success && (
                      <>
                        <span className="text-[10px] theme-text-muted shrink-0">{formatSize(r.size)}</span>
                        <button
                          onClick={() => download(r.data, r.name, r.type)}
                          className="text-blue-500 hover:text-blue-400 shrink-0"
                        >
                          <Download className="h-3 w-3" />
                        </button>
                      </>
                    )}
                    {!r.success && (
                      <span className="text-[10px] text-red-400 truncate max-w-[120px]">{r.error}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer action */}
        <div className="pt-3 mt-2 border-t" style={{ borderColor: "var(--border)" }}>
          <button
            onClick={run}
            disabled={!files.length || processing}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Play className="h-3.5 w-3.5" />
            {processing ? "Processing..." : `Run ${OPERATIONS.find((o) => o.id === operation)?.label || ""}`}
          </button>
        </div>
      </div>
    </div>
  );
}
