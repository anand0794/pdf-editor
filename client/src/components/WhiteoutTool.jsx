import { useState, useCallback, useRef, useEffect } from "react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export default function WhiteoutTool({ isActive, pdfData, pageIndex, zoom, onPdfDataChange, pageSize }) {
  const [drawing, setDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState(null);
  const [currentPoint, setCurrentPoint] = useState(null);
  const [rect, setRect] = useState(null);
  const [inputText, setInputText] = useState("");
  const inputRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isActive) {
      setDrawing(false);
      setStartPoint(null);
      setCurrentPoint(null);
      setRect(null);
      setInputText("");
    }
  }, [isActive]);

  useEffect(() => {
    if (rect && inputRef.current) {
      inputRef.current.focus();
    }
  }, [rect]);

  const toPdfCoords = useCallback((pixelRect) => {
    if (!pageSize) return null;
    const pdfX = pixelRect.left / zoom;
    const pdfY = pageSize.height - (pixelRect.top / zoom) - (pixelRect.height / zoom);
    const pdfW = pixelRect.width / zoom;
    const pdfH = pixelRect.height / zoom;
    return { x: pdfX, y: pdfY, width: pdfW, height: pdfH };
  }, [zoom, pageSize]);

  const handleMouseDown = useCallback((e) => {
    if (!isActive || rect) return;
    e.stopPropagation();
    const containerRect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - containerRect.left;
    const y = e.clientY - containerRect.top;
    setStartPoint({ x, y });
    setCurrentPoint({ x, y });
    setDrawing(true);
  }, [isActive, rect]);

  const handleMouseMove = useCallback((e) => {
    if (!drawing || !startPoint) return;
    const containerRect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - containerRect.left;
    const y = e.clientY - containerRect.top;
    setCurrentPoint({ x, y });
  }, [drawing, startPoint]);

  const handleMouseUp = useCallback(() => {
    if (!drawing || !startPoint || !currentPoint) return;
    setDrawing(false);
    const left = Math.min(startPoint.x, currentPoint.x);
    const top = Math.min(startPoint.y, currentPoint.y);
    const width = Math.abs(currentPoint.x - startPoint.x);
    const height = Math.abs(currentPoint.y - startPoint.y);
    if (width < 5 || height < 5) {
      setStartPoint(null);
      setCurrentPoint(null);
      return;
    }
    setRect({ left, top, width, height });
    setInputText("");
  }, [drawing, startPoint, currentPoint]);

  const handleConfirm = useCallback(async () => {
    if (!rect || !pdfData || !pageSize) return;
    const pdfCoords = toPdfCoords(rect);
    if (!pdfCoords) return;

    try {
      const pdfDoc = await PDFDocument.load(pdfData);
      const page = pdfDoc.getPage(pageIndex);
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

      // Draw white rectangle to cover existing content
      page.drawRectangle({
        x: pdfCoords.x - 2,
        y: pdfCoords.y - 2,
        width: pdfCoords.width + 4,
        height: pdfCoords.height + 4,
        color: rgb(1, 1, 1),
      });

      // Draw replacement text if provided
      if (inputText.trim()) {
        const fontSize = Math.max(8, Math.round(pdfCoords.height * 0.7));
        page.drawText(inputText, {
          x: pdfCoords.x + 2,
          y: pdfCoords.y + pdfCoords.height * 0.2,
          size: fontSize,
          font,
          color: rgb(0, 0, 0),
        });
      }

      const newBytes = await pdfDoc.save();
      onPdfDataChange(new Uint8Array(newBytes));
    } catch (err) {
      console.error("Whiteout failed:", err);
    }

    setRect(null);
    setStartPoint(null);
    setCurrentPoint(null);
    setInputText("");
  }, [rect, pdfData, pageIndex, inputText, toPdfCoords, onPdfDataChange, pageSize]);

  const handleCancel = useCallback(() => {
    setRect(null);
    setStartPoint(null);
    setCurrentPoint(null);
    setInputText("");
  }, []);

  const handleKeyDown = useCallback((e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleConfirm();
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleCancel();
    }
  }, [handleConfirm, handleCancel]);

  if (!isActive) return null;

  const drawingRect = drawing && startPoint && currentPoint ? {
    left: Math.min(startPoint.x, currentPoint.x),
    top: Math.min(startPoint.y, currentPoint.y),
    width: Math.abs(currentPoint.x - startPoint.x),
    height: Math.abs(currentPoint.y - startPoint.y),
  } : null;

  return (
    <div
      ref={containerRef}
      className="absolute inset-0"
      style={{ zIndex: 25, cursor: rect ? "default" : "crosshair", pointerEvents: "auto" }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {/* Drawing rectangle preview */}
      {drawingRect && (
        <div
          className="absolute border-2 border-blue-500 bg-white/50"
          style={{
            left: drawingRect.left,
            top: drawingRect.top,
            width: drawingRect.width,
            height: drawingRect.height,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Confirmed rectangle with text input */}
      {rect && (
        <>
          <div
            className="absolute bg-white border border-gray-300"
            style={{
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
              pointerEvents: "none",
            }}
          />
          <input
            ref={inputRef}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            className="absolute bg-transparent outline-none text-black"
            style={{
              left: rect.left + 2,
              top: rect.top + 2,
              width: rect.width - 4,
              height: rect.height - 4,
              fontSize: Math.max(10, Math.round((rect.height / zoom) * 0.6)),
              pointerEvents: "auto",
            }}
            placeholder="Type replacement text..."
          />
          <div
            className="absolute flex gap-1"
            style={{
              left: rect.left,
              top: rect.top + rect.height + 4,
              zIndex: 60,
              pointerEvents: "auto",
            }}
          >
            <button
              onClick={handleConfirm}
              className="rounded bg-blue-600 px-2 py-1 text-[10px] text-white hover:bg-blue-500"
            >
              Confirm (Enter)
            </button>
            <button
              onClick={handleCancel}
              className="rounded bg-gray-600 px-2 py-1 text-[10px] text-white hover:bg-gray-500"
            >
              Cancel (Esc)
            </button>
          </div>
        </>
      )}

      {/* Instruction hint */}
      {!rect && !drawing && (
        <div className="pointer-events-none absolute left-2 bottom-2 flex items-center gap-1.5 rounded-lg bg-black/70 px-3 py-1.5 text-[10px] text-white backdrop-blur-sm">
          Draw a rectangle to whiteout an area and type replacement text
        </div>
      )}
    </div>
  );
}
