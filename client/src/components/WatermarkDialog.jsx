import { useState, useRef } from "react";
import { X } from "lucide-react";

export default function WatermarkDialog({ isOpen, onClose, onApply }) {
  const [mode, setMode] = useState("text");
  const [text, setText] = useState("CONFIDENTIAL");
  const [opacity, setOpacity] = useState(0.3);
  const [rotation, setRotation] = useState(-45);
  const [position, setPosition] = useState("center");
  const [wFontSize, setWFontSize] = useState(48);
  const [imageData, setImageData] = useState(null);
  const fileRef = useRef(null);

  if (!isOpen) return null;

  const handleImageUpload = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = (ev) => setImageData(ev.target.result);
    r.readAsDataURL(f);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-96 rounded-xl border theme-border-strong theme-surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold theme-text">Add Watermark</h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text"><X className="h-4 w-4" /></button>
        </div>
        <div className="flex gap-2 mb-3">
          <button onClick={() => setMode("text")} className={`rounded px-3 py-1 text-xs ${mode === "text" ? "bg-blue-600 text-white" : "theme-surface-2 theme-text-2"}`}>Text</button>
          <button onClick={() => setMode("image")} className={`rounded px-3 py-1 text-xs ${mode === "image" ? "bg-blue-600 text-white" : "theme-surface-2 theme-text-2"}`}>Image</button>
        </div>
        {mode === "text" ? (
          <input value={text} onChange={(e) => setText(e.target.value)} className="mb-3 w-full rounded theme-surface-2 px-3 py-2 text-xs theme-text outline-none" placeholder="Watermark text..." />
        ) : (
          <div className="mb-3">
            <input ref={fileRef} type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            <button onClick={() => fileRef.current?.click()} className="rounded theme-surface-2 px-3 py-2 text-xs theme-text-2 theme-hover">
              {imageData ? "Image loaded" : "Choose image..."}
            </button>
          </div>
        )}
        <div className="space-y-2 mb-4">
          <label className="flex items-center justify-between text-[11px] theme-text-2">
            Opacity: {Math.round(opacity * 100)}%
            <input type="range" min="0.05" max="1" step="0.05" value={opacity} onChange={(e) => setOpacity(+e.target.value)} className="w-32" />
          </label>
          {mode === "text" && (
            <>
              <label className="flex items-center justify-between text-[11px] theme-text-2">
                Rotation: {rotation}°
                <input type="range" min="-90" max="90" step="5" value={rotation} onChange={(e) => setRotation(+e.target.value)} className="w-32" />
              </label>
              <label className="flex items-center justify-between text-[11px] theme-text-2">
                Font size: {wFontSize}px
                <input type="range" min="12" max="120" step="4" value={wFontSize} onChange={(e) => setWFontSize(+e.target.value)} className="w-32" />
              </label>
              <label className="flex items-center justify-between text-[11px] theme-text-2">
                Position:
                <select value={position} onChange={(e) => setPosition(e.target.value)} className="rounded theme-surface-2 px-2 py-0.5 text-xs theme-text outline-none">
                  <option value="center">Center</option>
                  <option value="top">Top</option>
                  <option value="bottom">Bottom</option>
                </select>
              </label>
            </>
          )}
        </div>
        <button
          onClick={() => onApply({ text: mode === "text" ? text : null, imageData: mode === "image" ? imageData : null, opacity, rotation, position, fontSize: wFontSize })}
          className="w-full rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500"
        >
          Apply Watermark
        </button>
      </div>
    </div>
  );
}
