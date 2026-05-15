import { useEffect, useRef, useCallback, useMemo, useState } from "react";
import { Document, Page } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { Moon, Sun, FileText, Columns2, ListCollapse, Map } from "lucide-react";
import CanvasOverlay from "./CanvasOverlay";
import CursorOverlay from "./CursorOverlay";
import OcrPanel from "./OcrPanel";
import FormFiller from "./FormFiller";
import SearchPanel from "./SearchPanel";
import MeasureTool from "./MeasureTool";
import DirectTextEditor from "./DirectTextEditor";
import WhiteoutTool from "./WhiteoutTool";
import { runOcrOnCanvas } from "../utils/ocrWorker";
import { extractFormFields, fillFormFields } from "../utils/pdfOperations";

// ── Minimap component (shown only in continuous mode) ──
function Minimap({ pdfData, currentPage, totalPages, zoom, containerRef, fileObj }) {
  const minimapScale = 0.15;
  const [viewportRect, setViewportRect] = useState({ top: 0, height: 100 });
  const minimapRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const update = () => {
      const scrollHeight = container.scrollHeight;
      const clientHeight = container.clientHeight;
      const scrollTop = container.scrollTop;
      if (scrollHeight <= 0) return;
      const pct = scrollTop / scrollHeight;
      const hPct = clientHeight / scrollHeight;
      setViewportRect({ top: pct * 100, height: hPct * 100 });
    };
    update();
    container.addEventListener("scroll", update);
    return () => container.removeEventListener("scroll", update);
  }, [containerRef, currentPage, totalPages, zoom]);

  const handleMinimapClick = useCallback((e) => {
    const container = containerRef.current;
    const minimap = minimapRef.current;
    if (!container || !minimap) return;
    const rect = minimap.getBoundingClientRect();
    const clickY = (e.clientY - rect.top) / rect.height;
    container.scrollTop = clickY * container.scrollHeight - container.clientHeight / 2;
  }, [containerRef]);

  return (
    <div
      ref={minimapRef}
      className="minimap-container"
      onClick={handleMinimapClick}
      title="Click to navigate"
    >
      <Document file={fileObj} loading={null}>
        <Page pageNumber={currentPage} scale={minimapScale} renderTextLayer={false} renderAnnotationLayer={false} />
      </Document>
      <div
        className="minimap-viewport-rect"
        style={{ top: `${viewportRect.top}%`, height: `${Math.max(viewportRect.height, 5)}%` }}
      />
    </div>
  );
}

// ── Page placeholder for virtualization ──
function PagePlaceholder({ width, height }) {
  return (
    <div
      className="flex items-center justify-center rounded"
      style={{
        width: width || 595,
        height: height || 842,
        background: "var(--bg-surface-2, #f9fafb)",
        border: "1px dashed var(--border, #e5e7eb)",
        color: "var(--text-muted)",
        fontSize: 12,
      }}
    >
      Loading...
    </div>
  );
}

export default function PdfViewer({
  pdfData, activeTool, currentPage, zoom, revision,
  onPageChange, onTotalPagesChange, onPdfDataChange, onToolChange,
  annotationsRef, strokeColor, fillColor, fontSize, fontFamily, strokeWidth,
  bold, italic, underlineFmt, textAlign, lineHeight,
  undoRedoRef, pendingImage, onImagePlaced, gridOn,
  cursors, sendCursor, collabEnabled, sendAnnotationUpdate,
  searchOpen, onSearchClose,
}) {
  const containerRef = useRef(null);
  const canvasOverlayRef = useRef(null);
  const [ocrResults, setOcrResults] = useState({});
  const [ocrProgress, setOcrProgress] = useState(null);
  const [formFields, setFormFields] = useState([]);
  const [pageSize, setPageSize] = useState(null);
  const [pdfInvert, setPdfInvert] = useState(false);
  const [viewMode, setViewMode] = useState("single");
  const [minimapOn, setMinimapOn] = useState(false);
  const [totalPagesLocal, setTotalPagesLocal] = useState(0);
  const totalPagesRef = useRef(0);
  const pageRefs = useRef({});

  const onDocumentLoadSuccess = useCallback(({ numPages }) => {
    totalPagesRef.current = numPages;
    setTotalPagesLocal(numPages);
    onTotalPagesChange(numPages);
  }, [onTotalPagesChange]);

  const onPageLoadSuccess = useCallback((page) => {
    if (page.view) {
      setPageSize({ width: page.view[2] - page.view[0], height: page.view[3] - page.view[1] });
    } else {
      setPageSize({ width: page.width / zoom, height: page.height / zoom });
    }
  }, [zoom]);

  useEffect(() => {
    if (pdfData) extractFormFields(pdfData).then(setFormFields).catch(() => setFormFields([]));
  }, [pdfData]);

  const handleFormFieldChange = useCallback((name, value) => {
    setFormFields((p) => p.map((f) => f.name === name ? { ...f, value } : f));
  }, []);

  const handleSaveFormFields = useCallback(async () => {
    if (!pdfData || !formFields.length) return;
    const vals = {}; formFields.forEach((f) => vals[f.name] = f.value);
    onPdfDataChange(new Uint8Array(await fillFormFields(pdfData, vals)));
  }, [pdfData, formFields, onPdfDataChange]);

  const handleRunOcr = useCallback(async (pageNum) => {
    const canvas = containerRef.current?.querySelector(".react-pdf__Page canvas");
    if (!canvas) return;
    setOcrProgress(0);
    try {
      const text = await runOcrOnCanvas(canvas, (pr) => setOcrProgress(pr));
      setOcrResults((p) => ({ ...p, [pageNum]: text }));
    } finally { setOcrProgress(null); }
  }, []);

  const handleMouseMove = useCallback((e) => {
    if (!collabEnabled || !sendCursor) return;
    const r = e.currentTarget.getBoundingClientRect();
    sendCursor(e.clientX - r.left, e.clientY - r.top, currentPage);
  }, [collabEnabled, sendCursor, currentPage]);

  // ── IntersectionObserver for continuous mode ──
  useEffect(() => {
    if (viewMode !== "continuous") return;
    const container = containerRef.current;
    if (!container) return;
    const observer = new IntersectionObserver(
      (entries) => {
        let bestEntry = null;
        let bestRatio = 0;
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio;
            bestEntry = entry;
          }
        });
        if (bestEntry) {
          const pageNum = parseInt(bestEntry.target.getAttribute("data-page-num"), 10);
          if (pageNum && pageNum !== currentPage) {
            onPageChange(pageNum);
          }
        }
      },
      { root: container, threshold: [0, 0.25, 0.5, 0.75, 1] }
    );
    Object.values(pageRefs.current).forEach((el) => { if (el) observer.observe(el); });
    return () => observer.disconnect();
  }, [viewMode, totalPagesLocal, currentPage, onPageChange]);

  // Arrow key pagination
  useEffect(() => {
    const step = viewMode === "spread" ? 2 : 1;
    const h = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "CANVAS" || e.target.isContentEditable || e.metaKey || e.ctrlKey) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault(); onPageChange((p) => Math.min(totalPagesRef.current, p + step));
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault(); onPageChange((p) => Math.max(1, p - step));
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onPageChange, viewMode]);

  const fileObj = useMemo(() => pdfData ? { data: pdfData.slice() } : null, [pdfData]);
  if (!fileObj) return null;

  // ── Helpers ──
  const totalPages = totalPagesLocal;
  const isActivePage = (pageNum) => pageNum === currentPage;

  // Virtualization: which pages to render in continuous mode
  const shouldRenderPage = (pageNum) => {
    if (viewMode !== "continuous") return true;
    return Math.abs(pageNum - currentPage) <= 2;
  };

  const placeholderW = pageSize ? pageSize.width * zoom : 595 * zoom;
  const placeholderH = pageSize ? pageSize.height * zoom : 842 * zoom;

  // ── Render a single page wrapper with overlays ──
  const renderPageBlock = (pageNum, showOverlays) => (
    <div
      key={pageNum}
      ref={(el) => { pageRefs.current[pageNum] = el; }}
      data-page-num={pageNum}
      className="relative inline-block shadow-2xl shadow-black/40"
      data-page-wrapper
    >
      {shouldRenderPage(pageNum) ? (
        <>
          <div className={pdfInvert ? "pdf-invert-dark" : ""}>
            <Page
              pageNumber={pageNum}
              scale={zoom}
              renderTextLayer={true}
              renderAnnotationLayer={true}
              onLoadSuccess={pageNum === currentPage ? onPageLoadSuccess : undefined}
            />
          </div>
          {gridOn && showOverlays && (
            <svg className="pointer-events-none absolute inset-0" style={{ zIndex: 1, width: "100%", height: "100%" }}>
              <defs>
                <pattern id={`grid-${pageNum}`} width={20 * zoom} height={20 * zoom} patternUnits="userSpaceOnUse">
                  <path d={`M ${20*zoom} 0 L 0 0 0 ${20*zoom}`} fill="none" stroke="rgba(59,130,246,0.12)" strokeWidth="0.5" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill={`url(#grid-${pageNum})`} />
            </svg>
          )}
          {showOverlays && (
            <>
              <CanvasOverlay
                ref={isActivePage(pageNum) ? canvasOverlayRef : undefined}
                pageNumber={pageNum} zoom={zoom} activeTool={activeTool} revision={revision}
                annotationsRef={annotationsRef} strokeColor={strokeColor} fillColor={fillColor}
                fontSize={fontSize} fontFamily={fontFamily} strokeWidth={strokeWidth}
                bold={bold} italic={italic} underlineFmt={underlineFmt} textAlign={textAlign} lineHeight={lineHeight}
                onUndoRedo={isActivePage(pageNum) ? (fns) => { if (undoRedoRef) undoRedoRef.current = fns; } : undefined}
                pendingImage={isActivePage(pageNum) ? pendingImage : null} onImagePlaced={onImagePlaced}
                sendAnnotationUpdate={sendAnnotationUpdate} collabEnabled={collabEnabled}
              />
              <DirectTextEditor
                pdfData={pdfData}
                pageIndex={pageNum - 1}
                zoom={zoom}
                revision={revision}
                onPdfDataChange={onPdfDataChange}
                isActive={activeTool === "textselect" && isActivePage(pageNum)}
                pageSize={pageSize}
              />
              {collabEnabled && isActivePage(pageNum) && <CursorOverlay cursors={cursors} currentPage={pageNum} />}
              {isActivePage(pageNum) && <MeasureTool isActive={activeTool === "measure"} zoom={zoom} />}
              {isActivePage(pageNum) && <WhiteoutTool isActive={activeTool === "whiteout"} pdfData={pdfData} pageIndex={pageNum - 1} zoom={zoom} onPdfDataChange={onPdfDataChange} pageSize={pageSize} />}
            </>
          )}
        </>
      ) : (
        <PagePlaceholder width={placeholderW} height={placeholderH} />
      )}
    </div>
  );

  // View mode toggle buttons
  const viewModeToggle = (
    <div className="absolute top-2 right-12 z-50 flex rounded-md overflow-hidden shadow-md" style={{ background: "var(--bg-secondary, #374151)", border: "1px solid var(--border, #4b5563)" }}>
      <button
        onClick={() => setViewMode("single")}
        className="p-1.5 transition-colors"
        style={{ background: viewMode === "single" ? "var(--accent)" : "transparent" }}
        title="Single page"
      >
        <FileText className="h-3.5 w-3.5" style={{ color: viewMode === "single" ? "white" : "var(--text-muted)" }} />
      </button>
      <button
        onClick={() => setViewMode("continuous")}
        className="p-1.5 transition-colors"
        style={{ background: viewMode === "continuous" ? "var(--accent)" : "transparent" }}
        title="Continuous scroll"
      >
        <ListCollapse className="h-3.5 w-3.5" style={{ color: viewMode === "continuous" ? "white" : "var(--text-muted)" }} />
      </button>
      <button
        onClick={() => setViewMode("spread")}
        className="p-1.5 transition-colors"
        style={{ background: viewMode === "spread" ? "var(--accent)" : "transparent" }}
        title="Two-page spread"
      >
        <Columns2 className="h-3.5 w-3.5" style={{ color: viewMode === "spread" ? "white" : "var(--text-muted)" }} />
      </button>
    </div>
  );

  // Spread mode: compute current pair
  const spreadPairs = useMemo(() => {
    const p = [];
    for (let i = 1; i <= totalPages; i += 2) p.push([i, i + 1 <= totalPages ? i + 1 : null]);
    return p;
  }, [totalPages]);
  const currentPair = useMemo(() => {
    const idx = spreadPairs.findIndex(([l, r]) => l === currentPage || r === currentPage);
    return spreadPairs[idx] || spreadPairs[0] || [1, null];
  }, [spreadPairs, currentPage]);

  // Controls bar (shared across modes)
  const controlsBar = (
    <div className="sticky top-0 z-50 flex gap-1 self-end mb-2" style={{ marginRight: 8 }}>
      <div className="flex rounded-md overflow-hidden shadow-md" style={{ background: "var(--bg-secondary, #374151)", border: "1px solid var(--border, #4b5563)" }}>
        {[["single", FileText, "Single page"], ["continuous", ListCollapse, "Continuous scroll"], ["spread", Columns2, "Two-page spread"]].map(([mode, Icon, title]) => (
          <button key={mode} onClick={() => setViewMode(mode)} className="p-1.5 transition-colors" style={{ background: viewMode === mode ? "var(--accent)" : "transparent" }} title={title}>
            <Icon className="h-3.5 w-3.5" style={{ color: viewMode === mode ? "white" : "var(--text-muted)" }} />
          </button>
        ))}
      </div>
      <button onClick={() => setPdfInvert((v) => !v)} className="rounded-md p-1.5 shadow-md transition-colors" style={{ background: "var(--bg-secondary, #374151)", border: "1px solid var(--border, #4b5563)" }} title={pdfInvert ? "Disable dark mode" : "Enable dark mode"}>
        {pdfInvert ? <Sun className="h-4 w-4 text-yellow-400" /> : <Moon className="h-4 w-4 text-gray-300" />}
      </button>
      {viewMode === "continuous" && (
        <button onClick={() => setMinimapOn((v) => !v)} className="rounded-md p-1.5 shadow-md transition-colors" style={{ background: minimapOn ? "var(--accent)" : "var(--bg-secondary, #374151)", border: "1px solid var(--border, #4b5563)" }} title={minimapOn ? "Hide minimap" : "Show minimap"}>
          <Map className="h-4 w-4" style={{ color: minimapOn ? "white" : "var(--text-muted)" }} />
        </button>
      )}
    </div>
  );

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <main ref={containerRef} className="relative flex-1 overflow-auto theme-viewport p-8" onMouseMove={handleMouseMove}>
        <SearchPanel isOpen={searchOpen} onClose={onSearchClose} containerRef={containerRef} pdfData={pdfData} pageIndex={currentPage - 1} onPdfDataChange={onPdfDataChange} />

        {activeTool === "textselect" && (
          <div className="pointer-events-none absolute left-1/2 top-2 z-50 -translate-x-1/2 rounded-lg bg-blue-600/90 px-4 py-1.5 text-xs font-medium text-white shadow-lg">
            Click on any text block to select it, then Delete or Replace directly in the PDF content
          </div>
        )}

        <div className="flex flex-col items-center gap-6">
          {controlsBar}
          <Document file={fileObj} onLoadSuccess={onDocumentLoadSuccess} onLoadError={(e) => console.error("PDF load error:", e)} loading={<div className="text-gray-500">Loading PDF...</div>}>
            {/* SINGLE mode */}
            {viewMode === "single" && renderPageBlock(currentPage, true)}

            {/* CONTINUOUS mode */}
            {viewMode === "continuous" && Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <div key={pageNum} className="mb-6 flex flex-col items-center">
                <div className="mb-1 text-[10px] font-medium" style={{ color: "var(--text-muted)" }}>Page {pageNum}</div>
                {renderPageBlock(pageNum, true)}
              </div>
            ))}

            {/* SPREAD mode */}
            {viewMode === "spread" && (
              <div className="flex flex-row gap-4 items-start">
                {currentPair.map((pageNum) =>
                  pageNum ? renderPageBlock(pageNum, isActivePage(pageNum)) : (
                    <div key="empty" style={{ width: placeholderW, height: placeholderH, background: "transparent" }} />
                  )
                )}
              </div>
            )}
          </Document>
        </div>

        {/* Minimap — only in continuous mode */}
        {viewMode === "continuous" && minimapOn && totalPages > 0 && (
          <Minimap
            pdfData={pdfData}
            currentPage={currentPage}
            totalPages={totalPages}
            zoom={zoom}
            containerRef={containerRef}
            fileObj={fileObj}
          />
        )}
      </main>
      <OcrPanel ocrResults={ocrResults} ocrProgress={ocrProgress} onRunOcr={handleRunOcr} currentPage={currentPage} />
      {formFields.length > 0 && <FormFiller fields={formFields} onFieldChange={handleFormFieldChange} onSave={handleSaveFormFields} />}
    </div>
  );
}

