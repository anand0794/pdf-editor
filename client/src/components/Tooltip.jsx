import { useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";

export default function Tooltip({ content, shortcut, children, position = "right" }) {
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState({ x: 0, y: 0 });
  const triggerRef = useRef(null);
  const timeoutRef = useRef(null);

  const show = useCallback(() => {
    timeoutRef.current = setTimeout(() => {
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      let x, y;
      if (position === "right") {
        x = r.right + 8;
        y = r.top + r.height / 2;
      } else if (position === "top") {
        x = r.left + r.width / 2;
        y = r.top - 8;
      } else {
        x = r.left + r.width / 2;
        y = r.bottom + 8;
      }
      setCoords({ x, y });
      setVisible(true);
    }, 350);
  }, [position]);

  const hide = useCallback(() => {
    clearTimeout(timeoutRef.current);
    setVisible(false);
  }, []);

  const transform =
    position === "right" ? "translateY(-50%)"
    : position === "top" ? "translateX(-50%) translateY(-100%)"
    : "translateX(-50%)";

  return (
    <div ref={triggerRef} onMouseEnter={show} onMouseLeave={hide} className="inline-flex">
      {children}
      {visible && createPortal(
        <div
          className="pointer-events-none fixed"
          style={{ left: coords.x, top: coords.y, transform, zIndex: 9999 }}
        >
          <div className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-[11px] font-medium shadow-lg"
            style={{ background: "var(--bg-surface)", border: "1px solid var(--border-strong)", color: "var(--text-primary)" }}>
            <span className="whitespace-nowrap">{content}</span>
            {shortcut && (
              <kbd className="rounded px-1.5 py-0.5 text-[9px] font-mono"
                style={{ background: "var(--bg-hover)", color: "var(--text-muted)" }}>
                {shortcut}
              </kbd>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
