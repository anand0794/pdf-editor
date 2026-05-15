import Tooltip from "./Tooltip";
import { Bold, Italic, UnderlineIcon, AlignLeft, AlignCenter, AlignRight, AlignJustify } from "lucide-react";

export default function TextFormatBar({ bold, italic, underline, textAlign, lineHeight, onToggleBold, onToggleItalic, onToggleUnderline, onAlignChange, onLineHeightChange }) {
  const btn = (active) => `tool-btn !w-7 !h-7 ${active ? "active" : ""}`;

  return (
    <div className="flex flex-col items-center gap-1 px-1">
      <div className="flex gap-0.5">
        <Tooltip content="Bold" shortcut="Ctrl+B" position="right">
          <button onClick={onToggleBold} className={btn(bold)}><Bold className="h-3.5 w-3.5" strokeWidth={bold ? 3 : 1.75} /></button>
        </Tooltip>
        <Tooltip content="Italic" shortcut="Ctrl+I" position="right">
          <button onClick={onToggleItalic} className={btn(italic)}><Italic className="h-3.5 w-3.5" /></button>
        </Tooltip>
        <Tooltip content="Underline" shortcut="Ctrl+U" position="right">
          <button onClick={onToggleUnderline} className={btn(underline)}><UnderlineIcon className="h-3.5 w-3.5" /></button>
        </Tooltip>
      </div>
      <div className="flex gap-0.5">
        <Tooltip content="Align Left" position="right">
          <button onClick={() => onAlignChange("left")} className={btn(textAlign === "left")}><AlignLeft className="h-3.5 w-3.5" /></button>
        </Tooltip>
        <Tooltip content="Align Center" position="right">
          <button onClick={() => onAlignChange("center")} className={btn(textAlign === "center")}><AlignCenter className="h-3.5 w-3.5" /></button>
        </Tooltip>
        <Tooltip content="Align Right" position="right">
          <button onClick={() => onAlignChange("right")} className={btn(textAlign === "right")}><AlignRight className="h-3.5 w-3.5" /></button>
        </Tooltip>
      </div>
      <Tooltip content="Line Spacing" position="right">
        <select value={lineHeight} onChange={(e) => onLineHeightChange(+e.target.value)} className="theme-input w-10 rounded-md px-0.5 py-0.5 text-[9px] outline-none border">
          {[1, 1.15, 1.3, 1.5, 1.75, 2, 2.5, 3].map((v) => <option key={v} value={v}>{v}x</option>)}
        </select>
      </Tooltip>
    </div>
  );
}
