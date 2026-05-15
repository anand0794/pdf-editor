import { useState } from "react";
import { X, FileText, Grid, Circle, Building2, Receipt, ClipboardList, BookOpen } from "lucide-react";

const TEMPLATES = [
  { id: "blank", name: "Blank", icon: FileText, description: "Empty white page" },
  { id: "lined", name: "Lined", icon: FileText, description: "Horizontal lines every 24pt" },
  { id: "grid", name: "Grid", icon: Grid, description: "Grid lines every 20pt" },
  { id: "dotted", name: "Dotted", icon: Circle, description: "Dot grid every 20pt" },
  { id: "letterhead", name: "Letterhead", icon: Building2, description: "Company header with footer" },
  { id: "invoice", name: "Invoice", icon: Receipt, description: "Invoice with table columns" },
  { id: "meeting", name: "Meeting Notes", icon: ClipboardList, description: "Structured meeting template" },
  { id: "cornell", name: "Cornell Notes", icon: BookOpen, description: "Cue/Notes/Summary layout" },
];

function TemplatePreview({ templateId }) {
  const w = 80;
  const h = 110;

  switch (templateId) {
    case "blank":
      return (
        <svg width={w} height={h} className="rounded border theme-border">
          <rect width={w} height={h} fill="white" />
        </svg>
      );
    case "lined":
      return (
        <svg width={w} height={h} className="rounded border theme-border">
          <rect width={w} height={h} fill="white" />
          {Array.from({ length: 12 }, (_, i) => (
            <line key={i} x1="8" y1={15 + i * 8} x2={w - 8} y2={15 + i * 8} stroke="#ddd" strokeWidth="0.5" />
          ))}
        </svg>
      );
    case "grid":
      return (
        <svg width={w} height={h} className="rounded border theme-border">
          <rect width={w} height={h} fill="white" />
          {Array.from({ length: 8 }, (_, i) => (
            <line key={`v${i}`} x1={10 + i * 9} y1="5" x2={10 + i * 9} y2={h - 5} stroke="#ddd" strokeWidth="0.3" />
          ))}
          {Array.from({ length: 11 }, (_, i) => (
            <line key={`h${i}`} x1="5" y1={10 + i * 9} x2={w - 5} y2={10 + i * 9} stroke="#ddd" strokeWidth="0.3" />
          ))}
        </svg>
      );
    case "dotted":
      return (
        <svg width={w} height={h} className="rounded border theme-border">
          <rect width={w} height={h} fill="white" />
          {Array.from({ length: 8 }, (_, i) =>
            Array.from({ length: 11 }, (_, j) => (
              <circle key={`${i}-${j}`} cx={10 + i * 9} cy={10 + j * 9} r="0.8" fill="#bbb" />
            ))
          )}
        </svg>
      );
    case "letterhead":
      return (
        <svg width={w} height={h} className="rounded border theme-border">
          <rect width={w} height={h} fill="white" />
          <rect x="10" y="8" width="40" height="5" rx="1" fill="#333" />
          <line x1="8" y1="18" x2={w - 8} y2="18" stroke="#333" strokeWidth="0.5" />
          <rect x="10" y="24" width="50" height="2" rx="1" fill="#ccc" />
          <rect x="10" y="30" width="45" height="2" rx="1" fill="#ccc" />
          <line x1="8" y1={h - 15} x2={w - 8} y2={h - 15} stroke="#ccc" strokeWidth="0.3" />
          <rect x="20" y={h - 10} width="35" height="2" rx="1" fill="#aaa" />
        </svg>
      );
    case "invoice":
      return (
        <svg width={w} height={h} className="rounded border theme-border">
          <rect width={w} height={h} fill="white" />
          <rect x="10" y="8" width="30" height="5" rx="1" fill="#333" />
          <line x1="8" y1="22" x2={w - 8} y2="22" stroke="#333" strokeWidth="0.5" />
          <line x1="8" y1="28" x2={w - 8} y2="28" stroke="#ddd" strokeWidth="0.3" />
          {Array.from({ length: 5 }, (_, i) => (
            <line key={i} x1="8" y1={34 + i * 8} x2={w - 8} y2={34 + i * 8} stroke="#eee" strokeWidth="0.3" />
          ))}
          {[25, 40, 55].map((x) => (
            <line key={x} x1={x} y1="22" x2={x} y2="74" stroke="#eee" strokeWidth="0.3" />
          ))}
          <line x1="8" y1="80" x2={w - 8} y2="80" stroke="#333" strokeWidth="0.3" />
          <rect x="45" y="84" width="20" height="3" rx="1" fill="#333" />
        </svg>
      );
    case "meeting":
      return (
        <svg width={w} height={h} className="rounded border theme-border">
          <rect width={w} height={h} fill="white" />
          <rect x="10" y="8" width="40" height="4" rx="1" fill="#333" />
          <rect x="10" y="16" width="25" height="2" rx="1" fill="#888" />
          <rect x="10" y="22" width="30" height="2" rx="1" fill="#888" />
          <line x1="8" y1="28" x2={w - 8} y2="28" stroke="#ddd" strokeWidth="0.3" />
          <rect x="10" y="32" width="20" height="3" rx="1" fill="#555" />
          <rect x="10" y="38" width="50" height="2" rx="1" fill="#ccc" />
          <rect x="10" y="43" width="45" height="2" rx="1" fill="#ccc" />
          <line x1="8" y1="50" x2={w - 8} y2="50" stroke="#ddd" strokeWidth="0.3" />
          <rect x="10" y="54" width="15" height="3" rx="1" fill="#555" />
          <rect x="10" y="60" width="55" height="2" rx="1" fill="#ccc" />
          <rect x="10" y="65" width="50" height="2" rx="1" fill="#ccc" />
          <rect x="10" y="70" width="48" height="2" rx="1" fill="#ccc" />
        </svg>
      );
    case "cornell":
      return (
        <svg width={w} height={h} className="rounded border theme-border">
          <rect width={w} height={h} fill="white" />
          <line x1="25" y1="5" x2="25" y2={h - 25} stroke="#999" strokeWidth="0.5" />
          <line x1="5" y1={h - 25} x2={w - 5} y2={h - 25} stroke="#999" strokeWidth="0.5" />
          <rect x="7" y="8" width="14" height="2" rx="1" fill="#888" />
          <rect x="7" y="20" width="14" height="2" rx="1" fill="#888" />
          <rect x="28" y="8" width="40" height="2" rx="1" fill="#ccc" />
          <rect x="28" y="14" width="35" height="2" rx="1" fill="#ccc" />
          <rect x="28" y="20" width="42" height="2" rx="1" fill="#ccc" />
          <rect x="28" y="26" width="38" height="2" rx="1" fill="#ccc" />
          <rect x="7" y={h - 20} width="55" height="2" rx="1" fill="#aaa" />
          <rect x="7" y={h - 14} width="50" height="2" rx="1" fill="#aaa" />
        </svg>
      );
    default:
      return null;
  }
}

export default function PageTemplates({ isOpen, onClose, onApply }) {
  const [selectedTemplate, setSelectedTemplate] = useState("blank");
  const [pageSize, setPageSize] = useState("A4");

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-[600px] max-h-[80vh] overflow-y-auto rounded-xl border theme-border-strong theme-surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold theme-text">Page Templates</h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Page size selector */}
        <div className="flex items-center gap-2 mb-4">
          <span className="text-xs theme-text-2">Page Size:</span>
          <button
            onClick={() => setPageSize("A4")}
            className={`rounded px-3 py-1 text-xs ${pageSize === "A4" ? "bg-blue-600 text-white" : "theme-surface-2 theme-text-2"}`}
          >
            A4
          </button>
          <button
            onClick={() => setPageSize("Letter")}
            className={`rounded px-3 py-1 text-xs ${pageSize === "Letter" ? "bg-blue-600 text-white" : "theme-surface-2 theme-text-2"}`}
          >
            Letter
          </button>
        </div>

        {/* Template grid */}
        <div className="grid grid-cols-4 gap-3 mb-4">
          {TEMPLATES.map((tmpl) => {
            const isSelected = selectedTemplate === tmpl.id;
            return (
              <button
                key={tmpl.id}
                onClick={() => setSelectedTemplate(tmpl.id)}
                className={`flex flex-col items-center gap-2 rounded-lg border p-3 transition-all ${
                  isSelected
                    ? "border-blue-500 bg-blue-500/10"
                    : "theme-border hover:border-blue-400/50 hover:bg-blue-400/5"
                }`}
              >
                <TemplatePreview templateId={tmpl.id} />
                <span className="text-[11px] font-medium theme-text">{tmpl.name}</span>
                <span className="text-[9px] theme-text-muted text-center leading-tight">{tmpl.description}</span>
              </button>
            );
          })}
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-xs theme-text-2 theme-surface-2 hover:theme-text"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onApply({ template: selectedTemplate, pageSize });
              onClose();
            }}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs text-white hover:bg-blue-500"
          >
            Create Page
          </button>
        </div>
      </div>
    </div>
  );
}
