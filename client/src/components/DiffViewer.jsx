import { useState, useRef, useCallback, useEffect } from "react";
import { X, Upload, ChevronLeft, ChevronRight, Layers, SplitSquareHorizontal, Diff, Loader2 } from "lucide-react";
import { Document, Page } from "react-pdf";
import * as pdfjsLib from "pdfjs-dist";

const VIEW_MODES = [
  { id: "side-by-side", label: "Side by Side", icon: SplitSquareHorizontal },
  { id: "overlay", label: "Overlay", icon: Layers },
  { id: "diff-only", label: "Diff Only", icon: Diff },
];

async function renderPageToCanvas(pdfData, pageNum, scale = 1.5) {
  const loadingTask = pdfjsLib.getDocument({ data: pdfData.slice() });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(pageNum);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
  return canvas;
}

function computePixelDiff(canvas1, canvas2, mode) {
  const w = Math.max(canvas1.width, canvas2.width);
  const h = Math.max(canvas1.height, canvas2.height);

  const result = document.createElement("canvas");
  result.width = w;
  result.height = h;
  const ctx = result.getContext("2d");

  const ctx1 = canvas1.getContext("2d");
  const ctx2 = canvas2.getContext("2d");

  const data1 = ctx1.getImageData(0, 0, canvas1.width, canvas1.height);
  const data2 = ctx2.getImageData(0, 0, canvas2.width, canvas2.height);
  const output = ctx.createImageData(w, h);

  let diffPixels = 0;
  const totalPixels = w * h;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;

      const inBounds1 = x < canvas1.width && y < canvas1.height;
      const inBounds2 = x < canvas2.width && y < canvas2.height;

      const idx1 = (y * canvas1.width + x) * 4;
      const idx2 = (y * canvas2.width + x) * 4;

      const r1 = inBounds1 ? data1.data[idx1] : 255;
      const g1 = inBounds1 ? data1.data[idx1 + 1] : 255;
      const b1 = inBounds1 ? data1.data[idx1 + 2] : 255;

      const r2 = inBounds2 ? data2.data[idx2] : 255;
      const g2 = inBounds2 ? data2.data[idx2 + 1] : 255;
      const b2 = inBounds2 ? data2.data[idx2 + 2] : 255;

      const diffR = Math.abs(r1 - r2);
      const diffG = Math.abs(g1 - g2);
      const diffB = Math.abs(b1 - b2);
      const isDiff = diffR + diffG + diffB > 30; // threshold

      if (isDiff) {
        diffPixels++;
        if (mode === "overlay") {
          // Show current in green tint, comparison in red tint where different
          output.data[idx] = Math.min(255, r1 + 80); // red channel boosted for diff
          output.data[idx + 1] = g2 > g1 ? Math.min(255, g2 + 40) : g1;
          output.data[idx + 2] = Math.min(255, Math.max(b1, b2));
          output.data[idx + 3] = 255;
        } else {
          // diff-only: highlight in magenta on white
          output.data[idx] = 255;
          output.data[idx + 1] = 50;
          output.data[idx + 2] = 100;
          output.data[idx + 3] = 255;
        }
      } else {
        if (mode === "overlay") {
          // Blend both at 50%
          output.data[idx] = Math.round((r1 + r2) / 2);
          output.data[idx + 1] = Math.round((g1 + g2) / 2);
          output.data[idx + 2] = Math.round((b1 + b2) / 2);
          output.data[idx + 3] = 255;
        } else {
          // diff-only: show as faint gray
          output.data[idx] = 240;
          output.data[idx + 1] = 240;
          output.data[idx + 2] = 240;
          output.data[idx + 3] = 255;
        }
      }
    }
  }

  ctx.putImageData(output, 0, 0);
  const diffPercent = totalPixels > 0 ? ((diffPixels / totalPixels) * 100).toFixed(2) : 0;
  return { canvas: result, diffPercent, diffPixels };
}

export default function DiffViewer({ isOpen, onClose, currentPdfData }) {
  const [comparePdfData, setComparePdfData] = useState(null);
  const [compareName, setCompareName] = useState("");
  const [viewMode, setViewMode] = useState("side-by-side");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages1, setTotalPages1] = useState(0);
  const [totalPages2, setTotalPages2] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [diffResult, setDiffResult] = useState(null);
  const [diffStats, setDiffStats] = useState(null);
  const fileRef = useRef(null);
  const diffCanvasRef = useRef(null);

  const maxPages = Math.max(totalPages1, totalPages2);

  const handleFileUpload = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setComparePdfData(new Uint8Array(ev.target.result));
      setCompareName(f.name);
      setCurrentPage(1);
      setDiffResult(null);
      setDiffStats(null);
    };
    reader.readAsArrayBuffer(f);
    e.target.value = "";
  };

  const runDiff = useCallback(async () => {
    if (!currentPdfData || !comparePdfData || viewMode === "side-by-side") return;
    setProcessing(true);
    setDiffResult(null);
    setDiffStats(null);

    try {
      const [canvas1, canvas2] = await Promise.all([
        renderPageToCanvas(currentPdfData, currentPage, 1.5),
        renderPageToCanvas(comparePdfData, currentPage, 1.5),
      ]);

      const { canvas, diffPercent, diffPixels } = computePixelDiff(canvas1, canvas2, viewMode);
      setDiffResult(canvas.toDataURL("image/png"));
      setDiffStats({ diffPercent, diffPixels });
    } catch (err) {
      console.error("Diff failed:", err);
      setDiffStats({ error: err.message });
    } finally {
      setProcessing(false);
    }
  }, [currentPdfData, comparePdfData, viewMode, currentPage]);

  useEffect(() => {
    if (comparePdfData && viewMode !== "side-by-side") {
      runDiff();
    } else {
      setDiffResult(null);
      setDiffStats(null);
    }
  }, [comparePdfData, viewMode, currentPage, runDiff]);

  if (!isOpen) return null;

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog-card w-[850px] max-h-[90vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold theme-text">
            <Diff className="h-4 w-4" style={{ color: "var(--accent)" }} />
            Visual Diff Viewer
          </h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Upload + Controls */}
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          <input ref={fileRef} type="file" accept=".pdf" onChange={handleFileUpload} className="hidden" />
          <button
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded px-3 py-2 text-xs theme-text theme-surface-2 theme-hover"
          >
            <Upload className="h-3.5 w-3.5" />
            {comparePdfData ? `Compare: ${compareName}` : "Upload PDF to compare"}
          </button>

          {comparePdfData && (
            <>
              {/* View mode tabs */}
              <div className="flex gap-1 rounded-lg p-0.5" style={{ background: "var(--bg-surface-2)" }}>
                {VIEW_MODES.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => setViewMode(id)}
                    className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] transition-colors ${
                      viewMode === id ? "bg-blue-600 text-white" : "theme-text-2 theme-hover"
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    {label}
                  </button>
                ))}
              </div>

              {/* Page navigation */}
              <div className="flex items-center gap-1 ml-auto">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                  className="icon-btn disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-[11px] font-medium theme-text-2 min-w-[4rem] text-center">
                  Page {currentPage} / {maxPages || "?"}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(maxPages, p + 1))}
                  disabled={currentPage >= maxPages}
                  className="icon-btn disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Diff stats */}
        {diffStats && !diffStats.error && viewMode !== "side-by-side" && (
          <div className="mb-3 rounded-lg px-3 py-2 flex items-center gap-3 text-[11px]" style={{ background: "var(--bg-surface-2)" }}>
            <span className="theme-text-2">Difference:</span>
            <span className={`font-semibold ${parseFloat(diffStats.diffPercent) > 5 ? "text-red-500" : parseFloat(diffStats.diffPercent) > 1 ? "text-yellow-500" : "text-green-500"}`}>
              {diffStats.diffPercent}%
            </span>
            <span className="theme-text-muted">({diffStats.diffPixels.toLocaleString()} pixels)</span>
          </div>
        )}

        {diffStats?.error && (
          <div className="mb-3 rounded-lg px-3 py-2 text-[11px] text-red-400" style={{ background: "var(--bg-surface-2)" }}>
            Diff error: {diffStats.error}. Ensure pdfjs-dist is available globally.
          </div>
        )}

        {/* Content area */}
        <div className="flex-1 overflow-auto rounded-lg border" style={{ borderColor: "var(--border)", background: "var(--viewport-bg)" }}>
          {!comparePdfData ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <Diff className="h-8 w-8 mx-auto mb-2 theme-text-muted" />
                <p className="text-xs theme-text-muted">Upload a PDF to compare against the current document</p>
              </div>
            </div>
          ) : processing ? (
            <div className="flex items-center justify-center h-64">
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin" style={{ color: "var(--accent)" }} />
                <p className="text-xs theme-text-muted">Computing visual diff...</p>
              </div>
            </div>
          ) : viewMode === "side-by-side" ? (
            <div className="flex gap-2 p-3 overflow-auto">
              {/* Left: current document */}
              <div className="flex-1 flex flex-col items-center min-w-0">
                <span className="text-[10px] font-medium theme-text-muted mb-1">Current</span>
                <div className="border rounded overflow-hidden" style={{ borderColor: "var(--border)" }}>
                  <Document file={{ data: currentPdfData.slice() }} loading={<Loader2 className="h-4 w-4 animate-spin m-4" />}>
                    <Page
                      pageNumber={currentPage}
                      width={350}
                      renderTextLayer={false}
                      renderAnnotationLayer={false}
                      onLoadSuccess={() => {}}
                    />
                  </Document>
                </div>
              </div>
              {/* Right: comparison document */}
              <div className="flex-1 flex flex-col items-center min-w-0">
                <span className="text-[10px] font-medium theme-text-muted mb-1">Comparison ({compareName})</span>
                <div className="border rounded overflow-hidden" style={{ borderColor: "var(--border)" }}>
                  <Document
                    file={{ data: comparePdfData.slice() }}
                    loading={<Loader2 className="h-4 w-4 animate-spin m-4" />}
                    onLoadSuccess={({ numPages }) => setTotalPages2(numPages)}
                  >
                    <Page
                      pageNumber={Math.min(currentPage, totalPages2 || currentPage)}
                      width={350}
                      renderTextLayer={false}
                      renderAnnotationLayer={false}
                    />
                  </Document>
                </div>
              </div>
              {/* Hidden document for page count */}
              <Document
                file={{ data: currentPdfData.slice() }}
                onLoadSuccess={({ numPages }) => setTotalPages1(numPages)}
                className="hidden"
              >
                <Page pageNumber={1} width={1} className="hidden" />
              </Document>
            </div>
          ) : diffResult ? (
            <div className="flex flex-col items-center p-3">
              <span className="text-[10px] font-medium theme-text-muted mb-2">
                {viewMode === "overlay" ? "Overlay (differences highlighted)" : "Diff Only (changed pixels in magenta)"}
              </span>
              <img
                ref={diffCanvasRef}
                src={diffResult}
                alt="Visual diff"
                className="max-w-full rounded border"
                style={{ borderColor: "var(--border)", maxHeight: "500px", objectFit: "contain" }}
              />
            </div>
          ) : (
            <div className="flex items-center justify-center h-64">
              <p className="text-xs theme-text-muted">Select a view mode to see the comparison</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
