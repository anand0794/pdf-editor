import { useState, useCallback, useRef, useEffect } from "react";
import { Ruler, X, Trash2 } from "lucide-react";

export default function MeasureTool({ isActive, zoom }) {
  const [measurements, setMeasurements] = useState([]);
  const [startPoint, setStartPoint] = useState(null);
  const [cursorPoint, setCursorPoint] = useState(null);
  const [hoveredIndex, setHoveredIndex] = useState(-1);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isActive) {
      setStartPoint(null);
      setCursorPoint(null);
    }
  }, [isActive]);

  const getPoint = useCallback((e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / zoom, y: (e.clientY - rect.top) / zoom };
  }, [zoom]);

  const handleMouseDown = useCallback((e) => {
    if (!isActive) return;
    e.stopPropagation();
    const pt = getPoint(e);
    if (!startPoint) {
      setStartPoint(pt);
    } else {
      const dx = pt.x - startPoint.x, dy = pt.y - startPoint.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      setMeasurements((prev) => [...prev, {
        start: startPoint, end: pt,
        distPt: Math.round(dist),
        distIn: (dist / 72).toFixed(2),
        distCm: (dist / 72 * 2.54).toFixed(2),
      }]);
      setStartPoint(null);
      setCursorPoint(null);
    }
  }, [isActive, startPoint, zoom, getPoint]);

  const handleMouseMove = useCallback((e) => {
    if (!isActive || !startPoint) return;
    setCursorPoint(getPoint(e));
  }, [isActive, startPoint, getPoint]);

  const handleDeleteMeasurement = useCallback((idx) => {
    setMeasurements((prev) => prev.filter((_, i) => i !== idx));
    setHoveredIndex(-1);
  }, []);

  const handleClear = useCallback(() => {
    setMeasurements([]);
    setStartPoint(null);
    setCursorPoint(null);
  }, []);

  const handleCancel = useCallback(() => {
    setStartPoint(null);
    setCursorPoint(null);
  }, []);

  if (!isActive && !measurements.length) return null;

  const liveDist = startPoint && cursorPoint ? (() => {
    const dx = cursorPoint.x - startPoint.x, dy = cursorPoint.y - startPoint.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    return { distPt: Math.round(d), distIn: (d / 72).toFixed(2), distCm: (d / 72 * 2.54).toFixed(2) };
  })() : null;

  return (
    <>
      {/* SVG layer for measurement lines and labels */}
      <svg
        className="pointer-events-none absolute inset-0"
        style={{ zIndex: 35, width: "100%", height: "100%" }}
      >
        {measurements.map((m, i) => {
          const midX = (m.start.x + m.end.x) / 2 * zoom;
          const midY = (m.start.y + m.end.y) / 2 * zoom;
          const isHovered = hoveredIndex === i;
          return (
            <g key={i} opacity={isHovered ? 0.6 : 1}>
              <line x1={m.start.x * zoom} y1={m.start.y * zoom} x2={m.end.x * zoom} y2={m.end.y * zoom} stroke={isHovered ? "#f87171" : "#ef4444"} strokeWidth={isHovered ? 3 : 2} strokeDasharray="6 3" />
              <circle cx={m.start.x * zoom} cy={m.start.y * zoom} r="4" fill="#ef4444" />
              <circle cx={m.end.x * zoom} cy={m.end.y * zoom} r="4" fill="#ef4444" />
              <rect x={midX - 60} y={midY - 22} width="120" height="18" rx="4" fill="rgba(0,0,0,0.75)" />
              <text x={midX} y={midY - 8} fill="white" fontSize="10" textAnchor="middle" fontFamily="system-ui">
                {m.distPt}pt · {m.distIn}in · {m.distCm}cm
              </text>
            </g>
          );
        })}
        {startPoint && cursorPoint && (
          <g>
            <line x1={startPoint.x * zoom} y1={startPoint.y * zoom} x2={cursorPoint.x * zoom} y2={cursorPoint.y * zoom} stroke="#3b82f6" strokeWidth="2" strokeDasharray="4 2" />
            <circle cx={startPoint.x * zoom} cy={startPoint.y * zoom} r="4" fill="#3b82f6" />
            <circle cx={cursorPoint.x * zoom} cy={cursorPoint.y * zoom} r="4" fill="#3b82f6" stroke="white" strokeWidth="1" />
            {liveDist && (
              <>
                <rect x={cursorPoint.x * zoom + 12} y={cursorPoint.y * zoom - 24} width="130" height="18" rx="4" fill="rgba(59,130,246,0.9)" />
                <text x={cursorPoint.x * zoom + 77} y={cursorPoint.y * zoom - 10} fill="white" fontSize="10" textAnchor="middle" fontFamily="system-ui">
                  {liveDist.distPt}pt · {liveDist.distIn}in · {liveDist.distCm}cm
                </text>
              </>
            )}
          </g>
        )}
      </svg>

      {/* HTML hover hit-areas for each measurement with delete button */}
      {measurements.map((m, i) => {
        const midX = (m.start.x + m.end.x) / 2 * zoom;
        const midY = (m.start.y + m.end.y) / 2 * zoom;
        return (
          <div
            key={`hit-${i}`}
            className="absolute flex items-center justify-center"
            style={{
              left: midX - 70,
              top: midY - 28,
              width: 140,
              height: 36,
              zIndex: 36,
              pointerEvents: "auto",
              cursor: "default",
            }}
            onMouseEnter={() => setHoveredIndex(i)}
            onMouseLeave={() => setHoveredIndex(-1)}
          >
            {hoveredIndex === i && (
              <button
                onClick={(e) => { e.stopPropagation(); handleDeleteMeasurement(i); }}
                className="flex items-center gap-1 rounded-md bg-red-600 px-2 py-1 text-[10px] font-medium text-white shadow-lg transition-all hover:bg-red-500"
              >
                <Trash2 className="h-3 w-3" /> Delete
              </button>
            )}
          </div>
        );
      })}

      {/* Interactive layer for placing new measurements */}
      {isActive && (
        <div
          ref={containerRef}
          className="absolute inset-0"
          style={{ zIndex: 34, cursor: "crosshair", pointerEvents: "auto" }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onContextMenu={(e) => { e.preventDefault(); handleCancel(); }}
        >
          {!startPoint && (
            <div className="pointer-events-none absolute left-2 bottom-2 flex items-center gap-1.5 rounded-lg bg-black/70 px-3 py-1.5 text-[10px] text-white backdrop-blur-sm">
              <Ruler className="h-3.5 w-3.5 text-red-400" />
              Click to set start point · Hover measurement to delete
            </div>
          )}
          {startPoint && (
            <div className="pointer-events-none absolute left-2 bottom-2 flex items-center gap-1.5 rounded-lg bg-blue-600/90 px-3 py-1.5 text-[10px] text-white backdrop-blur-sm">
              <Ruler className="h-3.5 w-3.5" />
              Click to set endpoint · Right-click to cancel
            </div>
          )}
        </div>
      )}
      {measurements.length > 0 && (
        <button
          onClick={(e) => { e.stopPropagation(); handleClear(); }}
          className="absolute right-2 bottom-2 flex items-center gap-1 rounded-lg bg-red-600/80 px-2.5 py-1.5 text-[10px] text-white hover:bg-red-600"
          style={{ pointerEvents: "auto", zIndex: 36 }}
        >
          <X className="h-3 w-3" /> Clear All
        </button>
      )}
    </>
  );
}
