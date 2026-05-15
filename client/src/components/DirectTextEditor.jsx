import { useState, useEffect, useCallback, useRef } from "react";
import { deleteTextInContent, replaceTextInContent, extractTextWithPositions } from "../utils/pdfContentEditor";
import { Trash2, Replace, Check, X, Loader2 } from "lucide-react";

export default function DirectTextEditor({ pdfData, pageIndex, zoom, onPdfDataChange, isActive, revision, pageSize }) {
  const [textItems, setTextItems] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [editMode, setEditMode] = useState(null);
  const [replaceValue, setReplaceValue] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const containerRef = useRef(null);

  // Extract text positions from rendered text layer spans
  useEffect(() => {
    if (!isActive) { setTextItems([]); setSelectedItem(null); return; }

    setTextItems([]);
    setSelectedItem(null);

    const extractSpans = () => {
      const wrapper = containerRef.current?.closest("[data-page-wrapper]");
      if (!wrapper) return false;
      const textLayer = wrapper.querySelector(".react-pdf__Page__textContent");
      if (!textLayer) return false;
      const spans = textLayer.querySelectorAll("span");
      if (spans.length === 0) return false;

      const wrapperRect = wrapper.getBoundingClientRect();
      const items = [];
      spans.forEach((span) => {
        const text = span.textContent?.trim();
        if (!text || text.length < 1) return;
        const rect = span.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) return;
        items.push({
          text,
          left: rect.left - wrapperRect.left,
          top: rect.top - wrapperRect.top,
          width: rect.width,
          height: rect.height,
        });
      });
      if (items.length > 0) { setTextItems(items); return true; }
      return false;
    };

    // Try immediately, then retry with increasing delays
    if (extractSpans()) return;
    let innerTimer;
    const timers = [
      setTimeout(() => { if (!extractSpans()) innerTimer = setTimeout(extractSpans, 500); }, 200),
      setTimeout(extractSpans, 800),
      setTimeout(extractSpans, 1500),
    ];
    return () => { timers.forEach(clearTimeout); clearTimeout(innerTimer); };
  }, [isActive, pageIndex, pdfData, zoom, revision]);

  useEffect(() => {
    if (editMode === "replace" && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editMode]);

  const toPdfCoords = useCallback((item) => {
    if (!pageSize) return null;
    const pdfX = item.left / zoom;
    const pdfY = pageSize.height - (item.top / zoom) - (item.height / zoom);
    const pdfW = item.width / zoom;
    const pdfH = item.height / zoom;
    return { x: pdfX, y: pdfY, width: pdfW, height: pdfH };
  }, [zoom, pageSize]);

  const handleDelete = useCallback(async () => {
    if (!selectedItem || !pdfData) return;
    setLoading(true);
    try {
      const coords = toPdfCoords(selectedItem);
      const newBytes = await deleteTextInContent(pdfData, pageIndex, selectedItem.text, coords);
      onPdfDataChange(new Uint8Array(newBytes));
      setSelectedItem(null);
      setEditMode(null);
    } catch (err) {
      console.error("Delete failed:", err);
    } finally {
      setLoading(false);
    }
  }, [selectedItem, pdfData, pageIndex, onPdfDataChange, toPdfCoords]);

  const handleReplace = useCallback(async () => {
    if (!selectedItem || !pdfData || !replaceValue) return;
    setLoading(true);
    try {
      const coords = toPdfCoords(selectedItem);
      const newBytes = await replaceTextInContent(pdfData, pageIndex, selectedItem.text, replaceValue, coords);
      onPdfDataChange(new Uint8Array(newBytes));
      setSelectedItem(null);
      setEditMode(null);
      setReplaceValue("");
    } catch (err) {
      console.error("Replace failed:", err);
    } finally {
      setLoading(false);
    }
  }, [selectedItem, pdfData, pageIndex, replaceValue, onPdfDataChange, toPdfCoords]);

  if (!isActive) return null;

  return (
    <div
      ref={containerRef}
      className="absolute inset-0"
      style={{ zIndex: 25 }}
      onClick={() => { setSelectedItem(null); setEditMode(null); }}
    >
      {/* Debug: show count */}
      {textItems.length === 0 && (
        <div className="absolute left-2 bottom-2 rounded bg-yellow-900/80 px-2 py-1 text-[10px] text-yellow-300">
          Loading text blocks...
        </div>
      )}

      {/* Clickable regions over each text span */}
      {textItems.map((item, i) => {
        const isSelected = selectedItem === item;
        return (
          <div
            key={`${i}-${item.text.slice(0, 10)}`}
            className={`absolute cursor-pointer border transition-all ${
              isSelected
                ? "border-blue-500 bg-blue-500/20"
                : "border-transparent hover:border-blue-400/50 hover:bg-blue-400/10"
            }`}
            style={{
              left: item.left,
              top: item.top,
              width: item.width,
              height: item.height,
              borderRadius: 2,
              pointerEvents: "auto",
            }}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedItem(isSelected ? null : item);
              setReplaceValue(item.text);
              setEditMode(null);
            }}
          />
        );
      })}

      {/* Floating editor for selected text */}
      {selectedItem && (
        <div
          className="absolute flex flex-col gap-2 rounded-xl border theme-border-strong theme-surface p-3 shadow-2xl"
          style={{
            left: Math.min(selectedItem.left, (containerRef.current?.offsetWidth || 500) - 300),
            top: selectedItem.top + selectedItem.height + 8,
            zIndex: 60,
            width: 300,
            pointerEvents: "auto",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2">
            <span className="flex-1 truncate text-xs font-medium theme-text">
              &ldquo;{selectedItem.text}&rdquo;
            </span>
            <button onClick={() => { setSelectedItem(null); setEditMode(null); }} className="rounded p-0.5 theme-text-muted hover:theme-text">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleDelete}
              disabled={loading}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-600/20 py-2 text-xs font-medium text-red-400 hover:bg-red-600/30 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              Delete from PDF
            </button>
            <button
              onClick={() => setEditMode(editMode === "replace" ? null : "replace")}
              disabled={loading}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600/20 py-2 text-xs font-medium text-blue-400 hover:bg-blue-600/30 disabled:opacity-50"
            >
              <Replace className="h-3.5 w-3.5" />
              Replace in PDF
            </button>
          </div>

          {editMode === "replace" && (
            <div className="flex gap-1.5">
              <input
                ref={inputRef}
                value={replaceValue}
                onChange={(e) => setReplaceValue(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleReplace(); if (e.key === "Escape") setEditMode(null); }}
                className="flex-1 rounded-lg theme-surface-2 px-3 py-2 text-xs theme-text outline-none ring-1 ring-blue-500/50 focus:ring-blue-500"
              />
              <button
                onClick={handleReplace}
                disabled={loading || !replaceValue}
                className="rounded-lg bg-blue-600 px-3 py-2 text-xs text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}

          <p className="text-[9px] theme-text-muted italic">
            Modifies the PDF content stream directly — the text is physically changed in the file.
          </p>
        </div>
      )}
    </div>
  );
}
