import { useMemo, useState, useCallback } from "react";
import { Document, Page } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { Trash2, ArrowUp, ArrowDown, RotateCw, Plus } from "lucide-react";
import Tooltip from "./Tooltip";

export default function PageThumbnails({ pdfData, currentPage, totalPages, onPageSelect, onDeletePage, onMovePage, onRotatePage, onInsertBlank }) {
  const fileObj = useMemo(() => (pdfData ? { data: pdfData.slice() } : null), [pdfData]);

  const [draggedIndex, setDraggedIndex] = useState(null);
  const [dropTargetIndex, setDropTargetIndex] = useState(null);

  const handleDragStart = useCallback((e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(index));
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggedIndex(null);
    setDropTargetIndex(null);
  }, []);

  const handleDragOver = useCallback((e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (draggedIndex === null) return;

    // Determine if dropping before or after the current item based on mouse position
    const rect = e.currentTarget.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    const targetIdx = e.clientY < midY ? index : index + 1;

    // Don't show indicator if dropping in the same position
    if (targetIdx !== draggedIndex && targetIdx !== draggedIndex + 1) {
      setDropTargetIndex(targetIdx);
    } else {
      setDropTargetIndex(null);
    }
  }, [draggedIndex]);

  const handleDrop = useCallback((e, index) => {
    e.preventDefault();
    if (draggedIndex === null) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    let targetIdx = e.clientY < midY ? index : index + 1;

    // Calculate the effective toIndex for the move
    // If dragging downward, account for the removal of the source item
    let toIndex = targetIdx;
    if (targetIdx > draggedIndex) {
      toIndex = targetIdx - 1;
    }

    if (toIndex !== draggedIndex) {
      onMovePage(draggedIndex, toIndex);
    }

    setDraggedIndex(null);
    setDropTargetIndex(null);
  }, [draggedIndex, onMovePage]);

  const handleDragLeave = useCallback((e) => {
    // Only clear if leaving the container entirely
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setDropTargetIndex(null);
    }
  }, []);

  if (!fileObj) return null;

  return (
    <aside className="sidebar-pages flex w-40 shrink-0 flex-col border-r theme-surface-2 theme-border h-full">
      <div className="px-3 py-2.5 border-b theme-border">
        <span className="text-[11px] font-semibold uppercase tracking-wider theme-text-muted">
          Pages ({totalPages})
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        <Document file={fileObj} onLoadError={(err) => console.error("Thumbnails load error:", err)}>
          {Array.from({ length: totalPages }, (_, i) => {
            const isActive = currentPage === i + 1;
            const isDragged = draggedIndex === i;
            return (
              <div key={i} className="relative" onDragLeave={handleDragLeave}>
                {/* Drop indicator - blue line before this item */}
                {dropTargetIndex === i && (
                  <div
                    className="pointer-events-none mx-2 mb-0.5"
                    style={{
                      height: "3px",
                      borderRadius: "2px",
                      background: "var(--accent, #3b82f6)",
                    }}
                  />
                )}

                {/* Insert blank page button - appears between thumbnails on hover */}
                {onInsertBlank && (
                  <div className="group/insert relative flex items-center justify-center h-3 -my-0.5 z-10">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onInsertBlank(i - 1);
                      }}
                      className="absolute flex items-center justify-center w-5 h-5 rounded-full opacity-0 transition-opacity group-hover/insert:opacity-100 hover:!opacity-100"
                      style={{
                        background: "var(--accent, #3b82f6)",
                        color: "white",
                        boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                      }}
                      title="Insert Blank Page"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                )}

                <div
                  className="group relative rounded-xl p-1.5 transition-all cursor-pointer"
                  style={{
                    background: isActive ? "var(--accent-subtle)" : "transparent",
                    boxShadow: isActive ? "inset 0 0 0 2px var(--accent)" : "none",
                    opacity: isDragged ? 0.4 : 1,
                  }}
                  draggable
                  onDragStart={(e) => handleDragStart(e, i)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => handleDragOver(e, i)}
                  onDrop={(e) => handleDrop(e, i)}
                  onClick={() => onPageSelect(i + 1)}
                >
                  <div className="overflow-hidden rounded-lg" style={{ boxShadow: "var(--shadow)" }}>
                    <Page pageNumber={i + 1} width={120} renderTextLayer={false} renderAnnotationLayer={false} />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between px-0.5">
                    <span className="text-[10px] font-medium theme-text-muted">{i + 1}</span>
                    <div className="flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                      {i > 0 && (
                        <Tooltip content="Move Page Up" position="top">
                          <button onClick={(e) => { e.stopPropagation(); onMovePage(i, i - 1); }} className="rounded p-0.5 theme-hover theme-text-muted">
                            <ArrowUp className="h-3 w-3" />
                          </button>
                        </Tooltip>
                      )}
                      {i < totalPages - 1 && (
                        <Tooltip content="Move Page Down" position="top">
                          <button onClick={(e) => { e.stopPropagation(); onMovePage(i, i + 1); }} className="rounded p-0.5 theme-hover theme-text-muted">
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </Tooltip>
                      )}
                      <Tooltip content="Rotate 90°" position="top">
                        <button onClick={(e) => { e.stopPropagation(); onRotatePage(i, 90); }} className="rounded p-0.5 theme-hover theme-text-muted">
                          <RotateCw className="h-3 w-3" />
                        </button>
                      </Tooltip>
                      {totalPages > 1 && (
                        <Tooltip content="Delete Page" position="top">
                          <button onClick={(e) => { e.stopPropagation(); onDeletePage(i); }} className="rounded p-0.5 text-red-500 hover:bg-red-500/10">
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </Tooltip>
                      )}
                    </div>
                  </div>
                </div>

                {/* Drop indicator - blue line after the last item */}
                {i === totalPages - 1 && dropTargetIndex === totalPages && (
                  <div
                    className="pointer-events-none mx-2 mt-0.5"
                    style={{
                      height: "3px",
                      borderRadius: "2px",
                      background: "var(--accent, #3b82f6)",
                    }}
                  />
                )}
              </div>
            );
          })}

          {/* Insert blank page button at the end */}
          {onInsertBlank && (
            <div className="group/insert relative flex items-center justify-center h-5 mt-1">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onInsertBlank(totalPages - 1);
                }}
                className="absolute flex items-center justify-center w-5 h-5 rounded-full opacity-0 transition-opacity group-hover/insert:opacity-100 hover:!opacity-100"
                style={{
                  background: "var(--accent, #3b82f6)",
                  color: "white",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                }}
                title="Insert Blank Page"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          )}
        </Document>
      </div>
    </aside>
  );
}
