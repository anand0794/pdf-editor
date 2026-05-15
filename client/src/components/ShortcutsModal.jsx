import { useState, useMemo } from "react";
import { X, Search } from "lucide-react";

const sections = [
  { title: "Tools", shortcuts: [
    ["V", "Select Object"],
    ["H", "Pan / Scroll"],
    ["S", "Edit PDF Text"],
    ["T", "Add Text Box"],
    ["N", "Sticky Note"],
    ["G", "Highlight"],
    ["U", "Underline"],
    ["R", "Rectangle"],
    ["C", "Ellipse"],
    ["L", "Line"],
    ["D", "Freehand Draw"],
    ["E", "Eraser"],
    ["I", "Insert Image"],
    ["X", "Redact Area"],
    ["M", "Measure"],
  ]},
  { title: "Navigation", shortcuts: [
    ["←", "Previous page"],
    ["→", "Next page"],
    ["+", "Zoom in"],
    ["−", "Zoom out"],
    ["Ctrl+0", "Zoom to fit"],
    ["Ctrl+1", "Zoom 100%"],
  ]},
  { title: "File", shortcuts: [
    ["Ctrl+S", "Save PDF"],
    ["Ctrl+P", "Print"],
    ["Ctrl+O", "Open file"],
    ["Ctrl+Shift+E", "Export"],
  ]},
  { title: "Formatting", shortcuts: [
    ["Ctrl+B", "Bold"],
    ["Ctrl+I", "Italic"],
    ["Ctrl+U", "Underline text"],
    ["Ctrl+Shift+L", "Align left"],
    ["Ctrl+Shift+R", "Align right"],
    ["Ctrl+Shift+C", "Align center"],
  ]},
  { title: "View", shortcuts: [
    ["Ctrl+G", "Toggle grid"],
    ["Ctrl+Shift+D", "Toggle dark mode"],
    ["?", "Show shortcuts"],
    ["Escape", "Deselect / Close"],
  ]},
  { title: "Edit", shortcuts: [
    ["Ctrl+Z", "Undo"],
    ["Ctrl+Shift+Z", "Redo"],
    ["Delete", "Delete selected"],
    ["Ctrl+F", "Search & Replace"],
    ["Ctrl+A", "Select all"],
    ["Ctrl+C", "Copy"],
    ["Ctrl+V", "Paste"],
  ]},
];

function KbdKey({ children }) {
  return (
    <kbd
      className="inline-flex items-center justify-center min-w-[22px] h-[22px] rounded px-1.5 text-[10px] font-mono font-semibold leading-none"
      style={{
        background: "var(--bg-hover)",
        color: "var(--text-secondary)",
        border: "1px solid var(--border-strong)",
        boxShadow: "0 1px 0 var(--border-strong)",
      }}
    >
      {children}
    </kbd>
  );
}

function renderKeys(keyStr) {
  const parts = keyStr.split("+");
  return (
    <span className="inline-flex items-center gap-0.5">
      {parts.map((part, i) => (
        <span key={i} className="inline-flex items-center gap-0.5">
          {i > 0 && <span className="text-[9px] mx-0.5" style={{ color: "var(--text-muted)" }}>+</span>}
          <KbdKey>{part}</KbdKey>
        </span>
      ))}
    </span>
  );
}

export default function ShortcutsModal({ isOpen, onClose }) {
  const [filter, setFilter] = useState("");

  const filteredSections = useMemo(() => {
    if (!filter.trim()) return sections;
    const q = filter.toLowerCase();
    return sections
      .map((sec) => ({
        ...sec,
        shortcuts: sec.shortcuts.filter(
          ([key, desc]) => desc.toLowerCase().includes(q) || key.toLowerCase().includes(q)
        ),
      }))
      .filter((sec) => sec.shortcuts.length > 0);
  }, [filter]);

  if (!isOpen) return null;

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog-card w-[600px] max-h-[80vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>Keyboard Shortcuts</h2>
          <button onClick={onClose} className="icon-btn"><X className="h-4 w-4" /></button>
        </div>

        {/* Search input */}
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} />
          <input
            type="text"
            placeholder="Filter shortcuts..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            autoFocus
            className="w-full rounded-lg pl-9 pr-3 py-2 text-xs outline-none transition-colors"
            style={{
              background: "var(--bg-input)",
              color: "var(--text-primary)",
              border: "1px solid var(--border)",
            }}
          />
        </div>

        {/* Scrollable content */}
        <div className="overflow-y-auto flex-1 space-y-5 pr-1">
          {filteredSections.length === 0 && (
            <p className="text-center text-xs py-8" style={{ color: "var(--text-muted)" }}>No matching shortcuts found.</p>
          )}
          {filteredSections.map((sec) => (
            <div key={sec.title}>
              <h3
                className="mb-2 text-[11px] font-semibold uppercase tracking-wider pb-1"
                style={{ color: "var(--accent)", borderBottom: "1px solid var(--border)" }}
              >
                {sec.title}
              </h3>
              <div className="grid grid-cols-2 gap-x-6 gap-y-0.5">
                {sec.shortcuts.map(([key, desc]) => (
                  <div key={key + desc} className="flex items-center justify-between py-1.5 rounded px-1 transition-colors hover:bg-[var(--bg-hover)]">
                    <span className="text-xs" style={{ color: "var(--text-secondary)" }}>{desc}</span>
                    <span className="ml-3 shrink-0">{renderKeys(key)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="mt-4 pt-3 text-[10px] text-center" style={{ color: "var(--text-muted)", borderTop: "1px solid var(--border)" }}>
          Press <KbdKey>?</KbdKey> anytime to toggle this panel
        </p>
      </div>
    </div>
  );
}
