import { useState, useRef, useEffect } from "react";
import { X, Pen, Upload } from "lucide-react";

export default function SignatureDialog({ isOpen, onClose, onApply }) {
  const [mode, setMode] = useState("draw");
  const [imageData, setImageData] = useState(null);
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!isOpen || mode !== "draw") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";

    const getPos = (e) => {
      const r = canvas.getBoundingClientRect();
      const t = e.touches?.[0];
      return { x: (t?.clientX || e.clientX) - r.left, y: (t?.clientY || e.clientY) - r.top };
    };

    const start = (e) => { e.preventDefault(); drawing.current = true; const p = getPos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); };
    const move = (e) => { if (!drawing.current) return; e.preventDefault(); const p = getPos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); };
    const end = () => { drawing.current = false; };

    canvas.addEventListener("mousedown", start);
    canvas.addEventListener("mousemove", move);
    canvas.addEventListener("mouseup", end);
    canvas.addEventListener("touchstart", start, { passive: false });
    canvas.addEventListener("touchmove", move, { passive: false });
    canvas.addEventListener("touchend", end);
    return () => {
      canvas.removeEventListener("mousedown", start);
      canvas.removeEventListener("mousemove", move);
      canvas.removeEventListener("mouseup", end);
      canvas.removeEventListener("touchstart", start);
      canvas.removeEventListener("touchmove", move);
      canvas.removeEventListener("touchend", end);
    };
  }, [isOpen, mode]);

  if (!isOpen) return null;

  const handleClear = () => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) { ctx.fillStyle = "white"; ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height); }
  };

  const handleApply = () => {
    if (mode === "draw") {
      onApply(canvasRef.current?.toDataURL("image/png"));
    } else {
      onApply(imageData);
    }
  };

  const handleFile = (e) => {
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
          <h3 className="text-sm font-semibold theme-text">Digital Signature</h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text"><X className="h-4 w-4" /></button>
        </div>
        <div className="flex gap-2 mb-3">
          <button onClick={() => setMode("draw")} className={`flex items-center gap-1 rounded px-3 py-1 text-xs ${mode === "draw" ? "bg-blue-600 text-white" : "theme-surface-2 theme-text-2"}`}><Pen className="h-3 w-3" />Draw</button>
          <button onClick={() => setMode("upload")} className={`flex items-center gap-1 rounded px-3 py-1 text-xs ${mode === "upload" ? "bg-blue-600 text-white" : "theme-surface-2 theme-text-2"}`}><Upload className="h-3 w-3" />Upload</button>
        </div>
        {mode === "draw" ? (
          <div className="mb-3">
            <canvas ref={canvasRef} width={340} height={150} className="w-full rounded border theme-border-strong cursor-crosshair" />
            <button onClick={handleClear} className="mt-1 text-[10px] theme-text-muted hover:theme-text">Clear</button>
          </div>
        ) : (
          <div className="mb-3">
            <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
            <button onClick={() => fileRef.current?.click()} className="rounded theme-surface-2 px-3 py-2 text-xs theme-text-2 theme-hover">{imageData ? "Image loaded" : "Upload signature image..."}</button>
          </div>
        )}
        <button onClick={handleApply} disabled={mode === "upload" && !imageData} className="w-full rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40">
          Place Signature
        </button>
      </div>
    </div>
  );
}
