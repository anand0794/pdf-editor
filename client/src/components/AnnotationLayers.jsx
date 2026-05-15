import { useState } from "react";
import { Eye, EyeOff, Trash2, Plus, Layers, X } from "lucide-react";

export default function AnnotationLayers({ isOpen, onToggle, layers, onToggleLayer, onAddLayer, onRenameLayer, onDeleteLayer }) {
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");

  const handleDoubleClick = (layer) => {
    setEditingId(layer.id);
    setEditName(layer.name);
  };

  const handleRenameSubmit = (layerId) => {
    if (editName.trim()) {
      onRenameLayer(layerId, editName.trim());
    }
    setEditingId(null);
    setEditName("");
  };

  const handleRenameKeyDown = (e, layerId) => {
    if (e.key === "Enter") {
      handleRenameSubmit(layerId);
    } else if (e.key === "Escape") {
      setEditingId(null);
      setEditName("");
    }
  };

  if (!isOpen) {
    return (
      <button onClick={onToggle} className="absolute bottom-24 right-4 z-20 flex items-center gap-1.5 rounded-lg theme-surface-2 px-3 py-2 text-xs theme-text shadow-lg theme-hover">
        <Layers className="h-3.5 w-3.5" /> Layers ({layers.length})
      </button>
    );
  }

  return (
    <aside className="flex w-60 shrink-0 flex-col border-l theme-border theme-surface">
      <div className="flex items-center justify-between border-b theme-border px-3 py-2">
        <span className="text-[11px] font-medium uppercase tracking-wider theme-text-muted">Layers</span>
        <button onClick={onToggle} className="theme-text-muted hover:theme-text"><X className="h-3.5 w-3.5" /></button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {layers.length === 0 && <p className="px-2 py-4 text-[11px] theme-text-muted">No layers defined.</p>}
        {layers.map((layer) => (
          <div key={layer.id} className="flex items-center gap-2 rounded-lg border theme-border theme-surface-2 px-2 py-1.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: layer.color }} />

            {editingId === layer.id ? (
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={(e) => handleRenameKeyDown(e, layer.id)}
                onBlur={() => handleRenameSubmit(layer.id)}
                autoFocus
                className="flex-1 rounded theme-surface px-1 py-0.5 text-xs theme-text outline-none"
              />
            ) : (
              <span
                className={`flex-1 text-xs select-none ${layer.visible ? "theme-text" : "theme-text-muted"}`}
                onDoubleClick={() => handleDoubleClick(layer)}
              >
                {layer.name}
              </span>
            )}

            <button onClick={() => onToggleLayer(layer.id)} className="rounded p-0.5 theme-text-muted hover:theme-text" title={layer.visible ? "Hide layer" : "Show layer"}>
              {layer.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            </button>
            <button onClick={() => onDeleteLayer(layer.id)} className="rounded p-0.5 theme-text-muted hover:text-red-400" title="Delete layer">
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>

      <div className="border-t theme-border p-2">
        <button onClick={onAddLayer} className="flex w-full items-center justify-center gap-1.5 rounded-lg theme-surface-2 px-3 py-1.5 text-xs theme-text theme-hover">
          <Plus className="h-3.5 w-3.5" /> Add Layer
        </button>
      </div>
    </aside>
  );
}

AnnotationLayers.defaultLayers = [
  { id: "layer-shapes", name: "Shapes", visible: true, color: "#3b82f6" },
  { id: "layer-text", name: "Text", visible: true, color: "#10b981" },
  { id: "layer-drawing", name: "Drawing", visible: true, color: "#f59e0b" },
  { id: "layer-images", name: "Images", visible: true, color: "#8b5cf6" },
];
