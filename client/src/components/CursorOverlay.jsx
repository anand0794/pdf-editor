export default function CursorOverlay({ cursors, currentPage }) {
  const visible = Object.entries(cursors).filter(
    ([, c]) => c.page === currentPage,
  );

  if (!visible.length) return null;

  return (
    <div className="pointer-events-none absolute inset-0" style={{ zIndex: 10 }}>
      {visible.map(([id, c]) => (
        <div
          key={id}
          className="absolute transition-all duration-100"
          style={{ left: c.x, top: c.y }}
        >
          <svg width="16" height="20" viewBox="0 0 16 20" fill="none">
            <path
              d="M1 1L1 15L5.5 11L10 18L12 17L7.5 10L13 10L1 1Z"
              fill={c.color}
              stroke="white"
              strokeWidth="1"
            />
          </svg>
          <span
            className="absolute left-4 top-3 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-medium text-white"
            style={{ backgroundColor: c.color }}
          >
            {c.name}
          </span>
        </div>
      ))}
    </div>
  );
}
