import { useState, useMemo, useCallback } from "react";
import { X, Plus, Trash2, Tag, Eye } from "lucide-react";

const LABEL_STYLES = [
  { value: "D", label: "Decimal (1, 2, 3...)" },
  { value: "r", label: "Roman Lower (i, ii, iii...)" },
  { value: "R", label: "Roman Upper (I, II, III...)" },
  { value: "a", label: "Alpha Lower (a, b, c...)" },
  { value: "A", label: "Alpha Upper (A, B, C...)" },
];

function toRomanLower(num) {
  const values = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1];
  const symbols = ["m", "cm", "d", "cd", "c", "xc", "l", "xl", "x", "ix", "v", "iv", "i"];
  let result = "";
  let n = num;
  for (let i = 0; i < values.length; i++) {
    while (n >= values[i]) {
      result += symbols[i];
      n -= values[i];
    }
  }
  return result;
}

function toRomanUpper(num) {
  return toRomanLower(num).toUpperCase();
}

function toAlphaLower(num) {
  let result = "";
  let n = num;
  while (n > 0) {
    n--;
    result = String.fromCharCode(97 + (n % 26)) + result;
    n = Math.floor(n / 26);
  }
  return result;
}

function toAlphaUpper(num) {
  return toAlphaLower(num).toUpperCase();
}

function formatLabel(style, number, prefix) {
  let formatted;
  switch (style) {
    case "r":
      formatted = toRomanLower(number);
      break;
    case "R":
      formatted = toRomanUpper(number);
      break;
    case "a":
      formatted = toAlphaLower(number);
      break;
    case "A":
      formatted = toAlphaUpper(number);
      break;
    case "D":
    default:
      formatted = String(number);
      break;
  }
  return (prefix || "") + formatted;
}

function generateLabels(ranges, totalPages) {
  const labels = [];
  const sorted = [...ranges].sort((a, b) => a.startPage - b.startPage);

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    const pageNum = pageIdx + 1;
    let activeRange = null;
    for (let r = sorted.length - 1; r >= 0; r--) {
      if (pageNum >= sorted[r].startPage) {
        activeRange = sorted[r];
        break;
      }
    }
    if (activeRange) {
      const offset = pageNum - activeRange.startPage;
      const number = activeRange.startNumber + offset;
      labels.push(formatLabel(activeRange.style, number, activeRange.prefix));
    } else {
      labels.push(String(pageNum));
    }
  }
  return labels;
}

let nextRangeId = 1;

export default function PageLabelsDialog({ isOpen, onClose, onApply, totalPages, currentPage }) {
  const [ranges, setRanges] = useState([
    { id: nextRangeId++, startPage: 1, style: "D", prefix: "", startNumber: 1 },
  ]);

  const preview = useMemo(() => generateLabels(ranges, totalPages || 10), [ranges, totalPages]);

  const addRange = useCallback(() => {
    const lastRange = ranges[ranges.length - 1];
    const newStart = lastRange ? Math.min(lastRange.startPage + 1, totalPages) : 1;
    setRanges((prev) => [
      ...prev,
      { id: nextRangeId++, startPage: newStart, style: "D", prefix: "", startNumber: 1 },
    ]);
  }, [ranges, totalPages]);

  const removeRange = useCallback((id) => {
    setRanges((prev) => prev.length > 1 ? prev.filter((r) => r.id !== id) : prev);
  }, []);

  const updateRange = useCallback((id, field, value) => {
    setRanges((prev) => prev.map((r) => r.id === id ? { ...r, [field]: value } : r));
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-[520px] max-h-[85vh] flex flex-col rounded-xl border theme-border-strong theme-surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold theme-text flex items-center gap-2">
            <Tag className="h-4 w-4" />
            Page Labels
          </h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 mb-4 pr-1">
          {/* Label Ranges */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[10px] font-medium uppercase tracking-wider theme-text-muted">
                Label Ranges
              </label>
              <button
                onClick={addRange}
                className="flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium text-blue-400 hover:bg-blue-600/10"
              >
                <Plus className="h-2.5 w-2.5" /> Add Range
              </button>
            </div>

            <div className="space-y-2">
              {ranges.map((range, idx) => (
                <div key={range.id} className="rounded-lg border theme-border theme-surface-2 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-medium theme-text-2">Range {idx + 1}</span>
                    {ranges.length > 1 && (
                      <button
                        onClick={() => removeRange(range.id)}
                        className="rounded p-0.5 theme-text-muted hover:text-red-400"
                        title="Remove range"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[9px] theme-text-muted">Start Page</label>
                      <input
                        type="number"
                        min="1"
                        max={totalPages || 999}
                        value={range.startPage}
                        onChange={(e) => updateRange(range.id, "startPage", Math.max(1, Math.min(totalPages || 999, parseInt(e.target.value) || 1)))}
                        className="mt-0.5 w-full rounded theme-surface px-2 py-1 text-xs theme-text outline-none border theme-border"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] theme-text-muted">Start Number</label>
                      <input
                        type="number"
                        min="1"
                        value={range.startNumber}
                        onChange={(e) => updateRange(range.id, "startNumber", Math.max(1, parseInt(e.target.value) || 1))}
                        className="mt-0.5 w-full rounded theme-surface px-2 py-1 text-xs theme-text outline-none border theme-border"
                      />
                    </div>
                  </div>

                  <div className="mt-2">
                    <label className="text-[9px] theme-text-muted">Style</label>
                    <select
                      value={range.style}
                      onChange={(e) => updateRange(range.id, "style", e.target.value)}
                      className="mt-0.5 w-full rounded theme-surface px-2 py-1 text-xs theme-text outline-none border theme-border cursor-pointer"
                    >
                      {LABEL_STYLES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="mt-2">
                    <label className="text-[9px] theme-text-muted">Prefix</label>
                    <input
                      value={range.prefix}
                      onChange={(e) => updateRange(range.id, "prefix", e.target.value)}
                      placeholder="e.g. Sec-"
                      className="mt-0.5 w-full rounded theme-surface px-2 py-1 text-xs theme-text outline-none border theme-border"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Preview */}
          <div>
            <label className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider theme-text-muted mb-2">
              <Eye className="h-3 w-3" />
              Preview
            </label>
            <div className="rounded-lg border theme-border theme-surface-2 p-3 max-h-40 overflow-y-auto">
              <div className="grid grid-cols-4 gap-1">
                {preview.map((label, i) => (
                  <div
                    key={i}
                    className={`rounded px-2 py-1 text-center text-[10px] ${
                      i + 1 === currentPage
                        ? "bg-blue-600/20 text-blue-400 font-medium"
                        : "theme-text-muted"
                    }`}
                  >
                    <span className="block text-[8px] opacity-50">p{i + 1}</span>
                    {label}
                  </div>
                ))}
              </div>
              {totalPages === 0 && (
                <p className="text-[10px] theme-text-muted text-center py-2">No pages to preview.</p>
              )}
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 rounded border theme-border py-2 text-xs font-medium theme-text-2 hover:theme-surface-2"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onApply({
                ranges: ranges.map((r) => ({
                  startPage: r.startPage,
                  style: r.style,
                  prefix: r.prefix,
                  startNumber: r.startNumber,
                })),
                labels: preview,
              });
              onClose();
            }}
            className="flex-1 rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500"
          >
            Apply Labels
          </button>
        </div>
      </div>
    </div>
  );
}
