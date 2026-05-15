import { useState, useMemo } from "react";
import { X, Hash, Type } from "lucide-react";

const POSITIONS = [
  { value: "top-left", label: "Top Left" },
  { value: "top-center", label: "Top Center" },
  { value: "top-right", label: "Top Right" },
  { value: "bottom-left", label: "Bottom Left" },
  { value: "bottom-center", label: "Bottom Center" },
  { value: "bottom-right", label: "Bottom Right" },
];

const FORMATS = [
  { value: "1", label: "1, 2, 3..." },
  { value: "01", label: "01, 02, 03..." },
  { value: "001", label: "001, 002, 003..." },
  { value: "page-of", label: "Page 1 of N" },
];

function formatPageNumber(format, pageNum, totalPages, prefix) {
  let num;
  switch (format) {
    case "01":
      num = String(pageNum).padStart(2, "0");
      break;
    case "001":
      num = String(pageNum).padStart(3, "0");
      break;
    case "page-of":
      return `${prefix}Page ${pageNum} of ${totalPages}`;
    default:
      num = String(pageNum);
  }
  return `${prefix}${num}`;
}

export default function PageNumberDialog({ isOpen, onClose, onApply, totalPages }) {
  const [position, setPosition] = useState("bottom-center");
  const [fontSize, setFontSize] = useState(10);
  const [startNumber, setStartNumber] = useState(1);
  const [prefix, setPrefix] = useState("");
  const [format, setFormat] = useState("1");

  const preview = useMemo(() => {
    return {
      first: formatPageNumber(format, startNumber, totalPages || 10, prefix),
      second: formatPageNumber(format, startNumber + 1, totalPages || 10, prefix),
      last: formatPageNumber(format, startNumber + (totalPages || 10) - 1, totalPages || 10, prefix),
    };
  }, [format, startNumber, prefix, totalPages]);

  if (!isOpen) return null;

  const positionRow = position.startsWith("top") ? "top" : "bottom";
  const positionCol = position.endsWith("left") ? "left" : position.endsWith("right") ? "right" : "center";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-[440px] rounded-xl border theme-border-strong theme-surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold theme-text flex items-center gap-2">
            <Hash className="h-4 w-4" />
            Page Numbers / Bates Numbering
          </h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 mb-4">
          {/* Position */}
          <div>
            <label className="text-[10px] font-medium theme-text-2">Position</label>
            <div className="mt-1 grid grid-cols-3 gap-1">
              {POSITIONS.map((pos) => (
                <button
                  key={pos.value}
                  onClick={() => setPosition(pos.value)}
                  className={`rounded px-2 py-1.5 text-[10px] font-medium transition ${
                    position === pos.value
                      ? "bg-blue-600 text-white"
                      : "theme-surface-2 theme-text-muted hover:theme-text"
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>
          </div>

          {/* Format */}
          <div>
            <label className="text-[10px] font-medium theme-text-2">Format</label>
            <div className="mt-1 grid grid-cols-2 gap-1">
              {FORMATS.map((fmt) => (
                <button
                  key={fmt.value}
                  onClick={() => setFormat(fmt.value)}
                  className={`rounded px-2 py-1.5 text-[10px] font-medium transition ${
                    format === fmt.value
                      ? "bg-blue-600 text-white"
                      : "theme-surface-2 theme-text-muted hover:theme-text"
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Prefix */}
          <div>
            <label className="text-[10px] font-medium theme-text-2 flex items-center gap-1">
              <Type className="h-3 w-3" />
              Prefix (for Bates numbering)
            </label>
            <input
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              placeholder='e.g. DOC-'
              className="mt-1 w-full rounded theme-surface-2 px-2 py-1.5 text-xs theme-text outline-none"
            />
          </div>

          {/* Starting number & Font size */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-medium theme-text-2">Starting Number</label>
              <input
                type="number"
                min="0"
                value={startNumber}
                onChange={(e) => setStartNumber(Math.max(0, parseInt(e.target.value) || 0))}
                className="mt-1 w-full rounded theme-surface-2 px-2 py-1.5 text-xs theme-text outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] font-medium theme-text-2">Font Size: {fontSize}px</label>
              <input
                type="range"
                min="8"
                max="24"
                value={fontSize}
                onChange={(e) => setFontSize(+e.target.value)}
                className="mt-2 w-full"
              />
            </div>
          </div>

          {/* Preview */}
          <div>
            <label className="text-[10px] font-medium theme-text-2">Preview</label>
            <div className="mt-1 rounded theme-surface-2 border theme-border p-3 relative h-24 flex flex-col justify-between">
              {/* Top row */}
              <div className="flex justify-between text-[10px] theme-text-muted">
                <span>{positionRow === "top" && positionCol === "left" ? preview.first : ""}</span>
                <span>{positionRow === "top" && positionCol === "center" ? preview.first : ""}</span>
                <span>{positionRow === "top" && positionCol === "right" ? preview.first : ""}</span>
              </div>
              {/* Center - page representation */}
              <div className="text-center text-[9px] theme-text-muted opacity-50">Page 1</div>
              {/* Bottom row */}
              <div className="flex justify-between text-[10px] theme-text-muted">
                <span>{positionRow === "bottom" && positionCol === "left" ? preview.first : ""}</span>
                <span>{positionRow === "bottom" && positionCol === "center" ? preview.first : ""}</span>
                <span>{positionRow === "bottom" && positionCol === "right" ? preview.first : ""}</span>
              </div>
            </div>
            <div className="mt-1 text-[9px] theme-text-muted">
              Samples: {preview.first} | {preview.second} | ... | {preview.last}
            </div>
          </div>
        </div>

        <button
          onClick={() => {
            onApply({ position, fontSize, startNumber, prefix, format });
            onClose();
          }}
          className="w-full rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500"
        >
          Apply to All Pages
        </button>
      </div>
    </div>
  );
}
