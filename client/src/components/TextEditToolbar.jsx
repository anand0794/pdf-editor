import { Trash2, Replace } from "lucide-react";

export default function TextEditToolbar({ position, selectedText, onDelete, onReplace, onDismiss }) {
  if (!position || !selectedText) return null;

  return (
    <div
      className="text-edit-toolbar absolute flex items-center gap-1.5 rounded-xl border theme-border-strong theme-surface px-3 py-2 shadow-2xl backdrop-blur-sm"
      style={{
        left: Math.max(0, position.x),
        top: Math.max(0, position.y - 48),
        zIndex: 50,
      }}
    >
      <span className="mr-1 max-w-[150px] truncate text-xs theme-text">
        &ldquo;{selectedText}&rdquo;
      </span>
      <div className="h-4 w-px bg-gray-700" />
      <button
        onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); onDelete(); }}
        className="flex items-center gap-1.5 rounded-lg bg-red-600/20 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-600/30 active:bg-red-600/40"
      >
        <Trash2 className="h-3.5 w-3.5" />
        Delete
      </button>
      <button
        onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); onReplace(); }}
        className="flex items-center gap-1.5 rounded-lg bg-blue-600/20 px-3 py-1.5 text-xs font-medium text-blue-400 hover:bg-blue-600/30 active:bg-blue-600/40"
      >
        <Replace className="h-3.5 w-3.5" />
        Replace
      </button>
      <button
        onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); onDismiss(); }}
        className="rounded-lg px-2 py-1.5 text-sm theme-text-muted hover:theme-surface-2 hover:theme-text"
      >
        &times;
      </button>
    </div>
  );
}
