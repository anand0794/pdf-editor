import { useRef } from "react";
import Tooltip from "./Tooltip";
import { X, Plus, FileText } from "lucide-react";

export default function TabBar({ tabs, activeTabId, onSelectTab, onCloseTab, onNewTab }) {
  const fileInputRef = useRef(null);

  const handleFile = (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach((f) => onNewTab(f));
    e.target.value = "";
  };

  return (
    <div className="flex h-9 shrink-0 items-center border-b overflow-x-auto theme-surface-2 theme-border" style={{ minHeight: 36 }}>
      <input ref={fileInputRef} type="file" accept=".pdf" multiple onChange={handleFile} className="hidden" />

      {tabs.map((tab) => {
        const isActive = tab.id === activeTabId;
        return (
          <div
            key={tab.id}
            onClick={() => onSelectTab(tab.id)}
            className={`group relative flex h-full shrink-0 cursor-pointer items-center gap-1.5 border-r px-3 transition-colors ${
              isActive ? "theme-surface" : "theme-hover"
            }`}
            style={{
              borderColor: "var(--border)",
              borderBottom: isActive ? "2px solid var(--accent)" : "2px solid transparent",
              maxWidth: 200,
            }}
          >
            <FileText className="h-3 w-3 shrink-0" style={{ color: isActive ? "var(--accent)" : "var(--text-muted)" }} />
            <span
              className="truncate text-[11px] font-medium"
              style={{ color: isActive ? "var(--text-primary)" : "var(--text-secondary)" }}
            >
              {tab.name}
            </span>
            {tab.modified && (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" title="Unsaved changes" />
            )}
            <Tooltip content="Close Tab" position="bottom">
              <button
                onClick={(e) => { e.stopPropagation(); onCloseTab(tab.id); }}
                className="ml-auto shrink-0 rounded p-0.5 opacity-0 transition-opacity group-hover:opacity-100"
                style={{ color: "var(--text-muted)" }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "var(--bg-hover)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              >
                <X className="h-3 w-3" />
              </button>
            </Tooltip>
          </div>
        );
      })}

      <Tooltip content="Open PDF" shortcut="Ctrl+O" position="bottom">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex h-full shrink-0 items-center gap-1 px-3 transition-colors"
          style={{ color: "var(--text-muted)" }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "var(--bg-hover)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="text-[11px]">Open</span>
        </button>
      </Tooltip>
    </div>
  );
}
