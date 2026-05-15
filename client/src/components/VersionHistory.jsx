import { Clock, RotateCcw, X } from "lucide-react";

export default function VersionHistory({
  versions,
  currentIndex,
  onRestore,
  isOpen,
  onToggle,
}) {
  if (!isOpen) {
    return (
      <button
        onClick={onToggle}
        className="absolute right-4 z-20 flex items-center gap-1.5 rounded-lg theme-surface-2 px-3 py-2 text-xs theme-text shadow-lg theme-hover"
        style={{ bottom: 80 }}
        title="Version History"
      >
        <Clock className="h-3.5 w-3.5" />
        History ({versions.length})
      </button>
    );
  }

  return (
    <aside className="flex w-56 shrink-0 flex-col border-l theme-border theme-surface">
      <div className="flex items-center justify-between border-b theme-border px-3 py-2">
        <span className="text-[11px] font-medium uppercase tracking-wider theme-text-muted">
          Version History
        </span>
        <button onClick={onToggle} className="rounded p-0.5 theme-text-muted hover:theme-text">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {versions.length === 0 && (
          <p className="px-3 py-4 text-xs theme-text-muted">No snapshots yet. Click Save to create one.</p>
        )}
        {versions.map((v, i) => (
          <div
            key={v.id}
            className={`border-b theme-border px-3 py-2.5 ${
              i === currentIndex ? "bg-blue-600/10" : "hover:theme-surface-2"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium theme-text">
                {v.label}
              </span>
              {i !== currentIndex && (
                <button
                  onClick={() => onRestore(i)}
                  className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-blue-400 hover:bg-blue-600/20"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  Restore
                </button>
              )}
            </div>
            <span className="text-[10px] theme-text-muted">{v.timestamp}</span>
            <span className="ml-2 text-[10px] theme-text-muted">{v.pages} pages</span>
            {i === currentIndex && (
              <span className="ml-2 text-[10px] font-medium text-blue-400">Current</span>
            )}
          </div>
        ))}
      </div>
    </aside>
  );
}
