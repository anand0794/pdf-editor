import { useState } from "react";
import { CheckSquare, Square, Highlighter, FlaskConical, Eye, EyeOff } from "lucide-react";

export default function FormFiller({ fields, onFieldChange, onSave }) {
  const [highlightFields, setHighlightFields] = useState(false);
  const [showSampleFilled, setShowSampleFilled] = useState(false);

  if (!fields || fields.length === 0) {
    return (
      <div className="border-t theme-border px-3 py-3">
        <p className="text-[11px] theme-text-muted">No form fields detected on this page.</p>
      </div>
    );
  }

  const handleFillSampleData = () => {
    fields.forEach((field) => {
      let sampleValue;
      switch (field.type) {
        case "text":
          sampleValue = generateSampleText(field.name);
          break;
        case "checkbox":
          sampleValue = true;
          break;
        case "select":
          sampleValue = field.options && field.options.length > 0 ? field.options[0] : "";
          break;
        default:
          sampleValue = "Sample";
      }
      onFieldChange(field.name, sampleValue);
    });
    setShowSampleFilled(true);
    setTimeout(() => setShowSampleFilled(false), 2000);
  };

  return (
    <div className="border-t theme-border theme-surface">
      <div className="px-3 py-1.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider theme-text-muted">
            Form Fields
          </span>
          <span className="inline-flex items-center justify-center h-4 min-w-[16px] px-1 rounded-full bg-blue-600 text-[9px] font-bold text-white">
            {fields.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setHighlightFields(!highlightFields)}
            className={`p-1 rounded text-[10px] flex items-center gap-1 ${
              highlightFields
                ? "bg-yellow-500/20 text-yellow-400"
                : "theme-text-muted hover:theme-text"
            }`}
            title="Highlight Fields"
          >
            {highlightFields ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
          </button>
          <button
            onClick={handleFillSampleData}
            className="p-1 rounded theme-text-muted hover:theme-text flex items-center gap-1"
            title="Fill All with Sample Data"
          >
            <FlaskConical className="h-3 w-3" />
          </button>
        </div>
      </div>

      {showSampleFilled && (
        <div className="mx-3 mb-2 rounded bg-green-500/10 border border-green-500/30 px-2 py-1">
          <p className="text-[10px] text-green-400">Sample data filled in all fields</p>
        </div>
      )}

      {highlightFields && (
        <div className="mx-3 mb-2 rounded bg-yellow-500/10 border border-yellow-500/30 px-2 py-1">
          <p className="text-[10px] text-yellow-400">
            <Highlighter className="h-3 w-3 inline mr-1" />
            Field highlighting active - fields are bordered in the list below
          </p>
        </div>
      )}

      <div className="max-h-60 overflow-y-auto px-3 pb-3">
        <div className="space-y-2">
          {fields.map((field) => (
            <div
              key={field.name}
              className={`rounded border p-2 ${
                highlightFields
                  ? field.type === "text"
                    ? "border-blue-400 bg-blue-500/5"
                    : field.type === "checkbox"
                    ? "border-green-400 bg-green-500/5"
                    : "border-purple-400 bg-purple-500/5"
                  : "theme-border"
              }`}
            >
              <label className="block text-[10px] font-medium theme-text-2 mb-1">
                {field.label || field.name}
                {highlightFields && (
                  <span className={`ml-1.5 inline-block rounded px-1 py-0.5 text-[9px] ${
                    field.type === "text"
                      ? "bg-blue-500/20 text-blue-400"
                      : field.type === "checkbox"
                      ? "bg-green-500/20 text-green-400"
                      : "bg-purple-500/20 text-purple-400"
                  }`}>
                    {field.type}
                  </span>
                )}
              </label>
              {field.type === "text" && (
                <input
                  type="text"
                  value={field.value || ""}
                  onChange={(e) => onFieldChange(field.name, e.target.value)}
                  className="w-full rounded theme-surface-2 px-2 py-1 text-xs theme-text outline-none focus:ring-1 focus:ring-blue-500"
                  placeholder={field.placeholder || "Enter text..."}
                />
              )}
              {field.type === "checkbox" && (
                <button
                  onClick={() => onFieldChange(field.name, !field.value)}
                  className="flex items-center gap-1.5 text-xs theme-text"
                >
                  {field.value ? (
                    <CheckSquare className="h-4 w-4 text-blue-400" />
                  ) : (
                    <Square className="h-4 w-4 theme-text-muted" />
                  )}
                  {field.value ? "Checked" : "Unchecked"}
                </button>
              )}
              {field.type === "select" && (
                <select
                  value={field.value || ""}
                  onChange={(e) => onFieldChange(field.name, e.target.value)}
                  className="w-full rounded theme-surface-2 px-2 py-1 text-xs theme-text outline-none"
                >
                  <option value="">Select...</option>
                  {(field.options || []).map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              )}
            </div>
          ))}
        </div>
        {onSave && (
          <button
            onClick={onSave}
            className="w-full mt-3 rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500"
          >
            Save to PDF
          </button>
        )}
      </div>
    </div>
  );
}

function generateSampleText(fieldName) {
  const name = fieldName.toLowerCase();
  if (name.includes("email")) return "sample@example.com";
  if (name.includes("phone") || name.includes("tel")) return "+1 (555) 123-4567";
  if (name.includes("name") && name.includes("first")) return "John";
  if (name.includes("name") && name.includes("last")) return "Doe";
  if (name.includes("name")) return "John Doe";
  if (name.includes("address")) return "123 Main St, Anytown, USA";
  if (name.includes("city")) return "Anytown";
  if (name.includes("state")) return "California";
  if (name.includes("zip") || name.includes("postal")) return "12345";
  if (name.includes("country")) return "United States";
  if (name.includes("date")) return "2026-01-15";
  if (name.includes("company") || name.includes("org")) return "Acme Corp";
  if (name.includes("title")) return "Software Engineer";
  if (name.includes("comment") || name.includes("note")) return "This is sample text for testing.";
  if (name.includes("url") || name.includes("website")) return "https://example.com";
  return "Sample Text";
}
