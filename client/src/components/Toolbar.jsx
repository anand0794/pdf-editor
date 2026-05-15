import { useEffect, useRef, useState } from "react";
import Tooltip from "./Tooltip";
import {
  MousePointer2, Type, TextCursor, Square, Circle, Minus, Pencil, Hand, Eraser,
  Highlighter, Underline as UnderlineIcon, StickyNote, ImagePlus, Undo2, Redo2,
  EyeOff, Ruler, MoveRight, Grid3x3, Lock, RectangleHorizontal,
  Bold, Italic, AlignLeft, AlignCenter, AlignRight,
  PanelLeftClose, PanelLeftOpen, ChevronUp,
} from "lucide-react";

const tools = [
  { id: "select", icon: MousePointer2, label: "Select", key: "V" },
  { id: "hand", icon: Hand, label: "Pan", key: "H" },
  { id: "textselect", icon: TextCursor, label: "Edit Text", key: "S" },
  { id: "whiteout", icon: RectangleHorizontal, label: "Whiteout", key: "W" },
  { id: "text", icon: Type, label: "Text Box", key: "T" },
  { id: "sticky", icon: StickyNote, label: "Note", key: "N" },
  { id: "draw", icon: Pencil, label: "Draw", key: "D" },
  { id: "eraser", icon: Eraser, label: "Eraser", key: "E" },
  { id: "highlight", icon: Highlighter, label: "Highlight", key: "G" },
  { id: "underline", icon: UnderlineIcon, label: "Underline", key: "U" },
  { id: "rectangle", icon: Square, label: "Rect", key: "R" },
  { id: "circle", icon: Circle, label: "Ellipse", key: "C" },
  { id: "line", icon: Minus, label: "Line", key: "L" },
  { id: "arrow", icon: MoveRight, label: "Arrow", key: "A" },
  { id: "image", icon: ImagePlus, label: "Image", key: "I" },
  { id: "redact", icon: EyeOff, label: "Redact", key: "X" },
  { id: "measure", icon: Ruler, label: "Measure", key: "M" },
];

const FONTS = [
  { value: "Helvetica, Arial, sans-serif", label: "Helvetica" },
  { value: "Inter, sans-serif", label: "Inter" },
  { value: "Roboto, sans-serif", label: "Roboto" },
  { value: "'Open Sans', sans-serif", label: "Open Sans" },
  { value: "Lato, sans-serif", label: "Lato" },
  { value: "Montserrat, sans-serif", label: "Montserrat" },
  { value: "'Playfair Display', serif", label: "Playfair" },
  { value: "Merriweather, serif", label: "Merriweather" },
  { value: "Georgia, serif", label: "Georgia" },
  { value: "'Times New Roman', serif", label: "Times New Roman" },
  { value: "'Source Code Pro', monospace", label: "Source Code" },
  { value: "'Courier Prime', monospace", label: "Courier" },
  { value: "Caveat, cursive", label: "Caveat" },
  { value: "Pacifico, cursive", label: "Pacifico" },
  { value: "'Dancing Script', cursive", label: "Dancing Script" },
];

const SIZES = [8,9,10,11,12,14,16,18,20,24,28,32,36,40,48,56,64,72,96];

// Primary tools shown on mobile bottom bar
const mobileTools = ["select", "text", "draw", "eraser", "rectangle", "highlight"];

export default function Toolbar({
  activeTool, onToolChange, strokeColor, fillColor, fontSize, fontFamily, strokeWidth,
  onStrokeColorChange, onFillColorChange, onFontSizeChange, onFontFamilyChange, onStrokeWidthChange,
  undoRedoRef, onImageUpload,
  bold, italic, underlineFmt, textAlign, lineHeight,
  onToggleBold, onToggleItalic, onToggleUnderline, onAlignChange, onLineHeightChange,
  onToggleGrid, gridOn, onToggleLock,
  onUndo, onRedo,
}) {
  const imageInputRef = useRef(null);
  const [expanded, setExpanded] = useState(true);
  const [mobileExpanded, setMobileExpanded] = useState(false);

  useEffect(() => {
    const handler = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT" || e.target.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tool = tools.find((t) => t.key.toLowerCase() === e.key.toLowerCase());
      if (tool) { e.preventDefault(); tool.id === "image" ? imageInputRef.current?.click() : onToolChange(tool.id); }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onToolChange]);

  const tb = (active) =>
    `flex items-center justify-center rounded-md transition-all ${
      active ? "bg-[var(--accent)] text-white shadow-sm" : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
    }`;

  const inputCls = "w-full rounded border px-1.5 py-[3px] text-[10px] outline-none";
  const inputStyle = { background: "var(--bg-input)", color: "var(--text-primary)", borderColor: "var(--border)" };
  const labelStyle = { color: "var(--text-muted)" };
  const sep = <div className="h-px w-full my-1.5" style={{ background: "var(--border)" }} />;

  // ── Mobile bottom bar ──
  const mobileBar = (
    <aside className="toolbar-mobile fixed bottom-0 left-0 right-0 z-40 flex flex-col border-t md:hidden"
      style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>
      <input ref={imageInputRef} type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = (ev) => { onImageUpload(ev.target.result); onToolChange("select"); }; r.readAsDataURL(f); e.target.value = ""; }} className="hidden" />

      {/* Expanded panel with all tools */}
      {mobileExpanded && (
        <div className="px-3 py-2 border-b" style={{ borderColor: "var(--border)" }}>
          <div className="flex flex-wrap gap-1 mb-2">
            {tools.filter((t) => !mobileTools.includes(t.id)).map(({ id, icon: Icon, label }) => (
              <button key={id} onClick={() => { id === "image" ? imageInputRef.current?.click() : onToolChange(id); setMobileExpanded(false); }}
                className={`${tb(activeTool === id)} w-9 h-9`}>
                <Icon className="h-4 w-4" strokeWidth={1.75} />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Tooltip content="Stroke">
              <label className="relative cursor-pointer">
                <div className="h-6 w-6 rounded border" style={{ background: strokeColor, borderColor: "var(--border-strong)" }} />
                <input type="color" value={strokeColor} onChange={(e) => onStrokeColorChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
              </label>
            </Tooltip>
            <Tooltip content="Fill">
              <label className="relative cursor-pointer">
                <div className="h-6 w-6 rounded border" style={{
                  background: fillColor === "transparent" ? "var(--bg-input)" : fillColor,
                  borderColor: "var(--border-strong)",
                  backgroundImage: fillColor === "transparent" ? "repeating-conic-gradient(var(--border) 0% 25%, transparent 0% 50%) 50% / 6px 6px" : "none",
                }} />
                <input type="color" value={fillColor === "transparent" ? "#000000" : fillColor} onChange={(e) => onFillColorChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
              </label>
            </Tooltip>
            <button onClick={onUndo} className={`${tb(false)} w-9 h-9`}><Undo2 className="h-4 w-4" /></button>
            <button onClick={onRedo} className={`${tb(false)} w-9 h-9`}><Redo2 className="h-4 w-4" /></button>
          </div>
        </div>
      )}

      {/* Primary mobile tool strip */}
      <div className="flex items-center justify-around px-2 py-1.5">
        {tools.filter((t) => mobileTools.includes(t.id)).map(({ id, icon: Icon, label }) => (
          <button key={id} onClick={() => onToolChange(id)}
            className={`${tb(activeTool === id)} w-10 h-10`}>
            <Icon className="h-5 w-5" strokeWidth={1.75} />
          </button>
        ))}
        <button onClick={() => setMobileExpanded((o) => !o)}
          className={`${tb(mobileExpanded)} w-10 h-10`}>
          <ChevronUp className={`h-5 w-5 transition-transform ${mobileExpanded ? "rotate-180" : ""}`} />
        </button>
      </div>
    </aside>
  );

  // ── Collapsed (desktop) ──
  if (!expanded) {
    return (
      <>
        <aside className="hidden md:flex w-[40px] shrink-0 flex-col items-center overflow-y-auto border-r py-1 gap-[1px]"
          style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>
          <input ref={imageInputRef} type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = (ev) => { onImageUpload(ev.target.result); onToolChange("select"); }; r.readAsDataURL(f); e.target.value = ""; }} className="hidden" />
          <Tooltip content="Expand">
            <button onClick={() => setExpanded(true)} className={`${tb(false)} w-7 h-7 mb-1`}>
              <PanelLeftOpen className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          {tools.map(({ id, icon: Icon, label, key }) => (
            <Tooltip key={id} content={label} shortcut={key}>
              <button onClick={() => id === "image" ? imageInputRef.current?.click() : onToolChange(id)} className={`${tb(activeTool === id)} w-7 h-7`}>
                <Icon className="h-[13px] w-[13px]" strokeWidth={1.75} />
              </button>
            </Tooltip>
          ))}
          <div className="h-px w-5 my-1" style={{ background: "var(--border)" }} />
          <Tooltip content="Undo"><button onClick={onUndo} className={`${tb(false)} w-7 h-7`}><Undo2 className="h-3 w-3" /></button></Tooltip>
          <Tooltip content="Redo"><button onClick={onRedo} className={`${tb(false)} w-7 h-7`}><Redo2 className="h-3 w-3" /></button></Tooltip>
        </aside>
        {mobileBar}
      </>
    );
  }

  // ── Expanded (desktop) ──
  return (
    <>
      <aside className="hidden md:flex w-[152px] shrink-0 flex-col overflow-y-auto border-r py-1.5 px-1"
        style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>
        <input ref={imageInputRef} type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = (ev) => { onImageUpload(ev.target.result); onToolChange("select"); }; r.readAsDataURL(f); e.target.value = ""; }} className="hidden" />

        <div className="flex justify-end mb-1">
          <Tooltip content="Collapse">
            <button onClick={() => setExpanded(false)} className={`${tb(false)} w-5 h-5`}>
              <PanelLeftClose className="h-3 w-3" />
            </button>
          </Tooltip>
        </div>

        {/* Tools: rows of 4, fills evenly since 17 tools = 4 rows of 4 + 1 extra → pad to fill */}
        <div className="flex flex-wrap gap-[2px] mb-1.5">
          {tools.map(({ id, icon: Icon, label, key }) => (
            <Tooltip key={id} content={label} shortcut={key}>
              <button onClick={() => id === "image" ? imageInputRef.current?.click() : onToolChange(id)}
                className={`${tb(activeTool === id)} w-[33px] h-[26px]`}>
                <Icon className="h-[12px] w-[12px]" strokeWidth={1.75} />
              </button>
            </Tooltip>
          ))}
        </div>

        {sep}

        {/* Undo / Redo / Grid / Lock */}
        <div className="flex gap-[2px] mb-1.5">
          <Tooltip content="Undo" shortcut="Ctrl+Z"><button onClick={onUndo} className={`${tb(false)} w-[33px] h-[26px]`}><Undo2 className="h-[12px] w-[12px]" /></button></Tooltip>
          <Tooltip content="Redo" shortcut="Ctrl+Shift+Z"><button onClick={onRedo} className={`${tb(false)} w-[33px] h-[26px]`}><Redo2 className="h-[12px] w-[12px]" /></button></Tooltip>
          <Tooltip content={gridOn ? "Hide Grid" : "Grid"}><button onClick={onToggleGrid} className={`${tb(gridOn)} w-[33px] h-[26px]`}><Grid3x3 className="h-[12px] w-[12px]" /></button></Tooltip>
          <Tooltip content="Lock"><button onClick={onToggleLock} className={`${tb(false)} w-[33px] h-[26px]`}><Lock className="h-[12px] w-[12px]" /></button></Tooltip>
        </div>

        {sep}

        {/* B/I/U + Alignment - 2 rows of 3 */}
        <div className="flex gap-[2px] mb-1">
          <Tooltip content="Bold" shortcut="Ctrl+B"><button onClick={onToggleBold} className={`${tb(bold)} w-[32px] h-[24px]`}><Bold className="h-[11px] w-[11px]" strokeWidth={bold ? 3 : 1.75} /></button></Tooltip>
          <Tooltip content="Italic" shortcut="Ctrl+I"><button onClick={onToggleItalic} className={`${tb(italic)} w-[32px] h-[24px]`}><Italic className="h-[11px] w-[11px]" /></button></Tooltip>
          <Tooltip content="Underline" shortcut="Ctrl+U"><button onClick={onToggleUnderline} className={`${tb(underlineFmt)} w-[32px] h-[24px]`}><UnderlineIcon className="h-[11px] w-[11px]" /></button></Tooltip>
        </div>
        <div className="flex gap-[2px] mb-1.5">
          <Tooltip content="Left"><button onClick={() => onAlignChange("left")} className={`${tb(textAlign === "left")} w-[32px] h-[24px]`}><AlignLeft className="h-[11px] w-[11px]" /></button></Tooltip>
          <Tooltip content="Center"><button onClick={() => onAlignChange("center")} className={`${tb(textAlign === "center")} w-[32px] h-[24px]`}><AlignCenter className="h-[11px] w-[11px]" /></button></Tooltip>
          <Tooltip content="Right"><button onClick={() => onAlignChange("right")} className={`${tb(textAlign === "right")} w-[32px] h-[24px]`}><AlignRight className="h-[11px] w-[11px]" /></button></Tooltip>
        </div>

        {sep}

        {/* Stroke color */}
        <div className="mb-1.5">
          <span className="text-[8px] font-semibold uppercase tracking-wider mb-[3px] block" style={labelStyle}>Stroke</span>
          <div className="flex items-center gap-1.5">
            <Tooltip content="Stroke Color">
              <label className="relative cursor-pointer">
                <div className="h-6 w-6 rounded border-2" style={{
                  background: strokeColor === "transparent" ? "var(--bg-input)" : strokeColor,
                  borderColor: "var(--border-strong)",
                  backgroundImage: strokeColor === "transparent" ? "repeating-conic-gradient(var(--border) 0% 25%, transparent 0% 50%) 50% / 6px 6px" : "none",
                }} />
                <input type="color" value={strokeColor === "transparent" ? "#000000" : strokeColor} onChange={(e) => onStrokeColorChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
              </label>
            </Tooltip>
            <button onClick={() => onStrokeColorChange("transparent")} className="rounded px-1.5 py-0.5 text-[8px] transition-colors" style={{ color: "var(--text-muted)", border: "1px solid var(--border)" }}>None</button>
          </div>
        </div>

        {/* Fill color */}
        <div className="mb-1.5">
          <span className="text-[8px] font-semibold uppercase tracking-wider mb-[3px] block" style={labelStyle}>Fill</span>
          <div className="flex items-center gap-1.5">
            <Tooltip content="Fill Color">
              <label className="relative cursor-pointer">
                <div className="h-6 w-6 rounded border-2" style={{
                  background: fillColor === "transparent" ? "var(--bg-input)" : fillColor,
                  borderColor: "var(--border-strong)",
                  backgroundImage: fillColor === "transparent" ? "repeating-conic-gradient(var(--border) 0% 25%, transparent 0% 50%) 50% / 6px 6px" : "none",
                }} />
                <input type="color" value={fillColor === "transparent" ? "#000000" : fillColor} onChange={(e) => onFillColorChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
              </label>
            </Tooltip>
            <button onClick={() => onFillColorChange("transparent")} className="rounded px-1.5 py-0.5 text-[8px] transition-colors" style={{ color: "var(--text-muted)", border: "1px solid var(--border)" }}>None</button>
          </div>
        </div>

        {sep}

        {/* Font */}
        <div className="mb-1.5">
          <span className="text-[8px] font-semibold uppercase tracking-wider mb-[2px] block" style={labelStyle}>Font</span>
          <select value={fontFamily} onChange={(e) => onFontFamilyChange(e.target.value)} className={inputCls} style={inputStyle}>
            {FONTS.map((f) => <option key={f.value} value={f.value} style={{ fontFamily: f.value }}>{f.label}</option>)}
          </select>
        </div>

        {/* Size + Stroke */}
        <div className="flex gap-1 mb-1.5">
          <div className="flex-1">
            <span className="text-[8px] font-semibold uppercase tracking-wider mb-[2px] block" style={labelStyle}>Size</span>
            <select value={fontSize} onChange={(e) => onFontSizeChange(+e.target.value)} className={inputCls} style={inputStyle}>
              {SIZES.map((s) => <option key={s} value={s}>{s}px</option>)}
            </select>
          </div>
          <div className="flex-1">
            <span className="text-[8px] font-semibold uppercase tracking-wider mb-[2px] block" style={labelStyle}>Stroke</span>
            <select value={strokeWidth} onChange={(e) => onStrokeWidthChange(+e.target.value)} className={inputCls} style={inputStyle}>
              {[1,2,3,4,5,6,8,10].map((w) => <option key={w} value={w}>{w}px</option>)}
            </select>
          </div>
        </div>

        {/* Spacing */}
        <div>
          <span className="text-[8px] font-semibold uppercase tracking-wider mb-[2px] block" style={labelStyle}>Spacing</span>
          <select value={lineHeight} onChange={(e) => onLineHeightChange(+e.target.value)} className={inputCls} style={inputStyle}>
            {[1, 1.15, 1.3, 1.5, 1.75, 2, 2.5, 3].map((v) => <option key={v} value={v}>{v}x</option>)}
          </select>
        </div>
      </aside>
      {mobileBar}
    </>
  );
}
