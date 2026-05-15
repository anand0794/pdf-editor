import { useState, useCallback } from "react";
import { X, Plus, TextCursorInput, CheckSquare, ChevronDown, Trash2, Edit3, MousePointer } from "lucide-react";
import { addFormField } from "../utils/pdfOperations";

export default function FormFieldCreator({ isOpen, onClose, pdfData, pageIndex, onPdfDataChange, zoom }) {
  const [fields, setFields] = useState([]);
  const [placing, setPlacing] = useState(null); // null or { type, name, defaultValue, options }
  const [fieldType, setFieldType] = useState("text");
  const [fieldName, setFieldName] = useState("");
  const [fieldDefaultValue, setFieldDefaultValue] = useState("");
  const [fieldOptions, setFieldOptions] = useState(""); // comma-separated for dropdown
  const [editingIndex, setEditingIndex] = useState(null);
  const [error, setError] = useState("");
  const [applying, setApplying] = useState(false);

  const resetForm = useCallback(() => {
    setFieldType("text");
    setFieldName("");
    setFieldDefaultValue("");
    setFieldOptions("");
    setEditingIndex(null);
    setError("");
  }, []);

  if (!isOpen) return null;

  const handleStartPlacing = () => {
    if (!fieldName.trim()) {
      setError("Field name is required");
      return;
    }
    if (fieldType === "dropdown" && !fieldOptions.trim()) {
      setError("Dropdown options are required");
      return;
    }
    setError("");
    const newField = {
      type: fieldType,
      name: fieldName.trim(),
      defaultValue: fieldDefaultValue,
      options: fieldType === "dropdown" ? fieldOptions.split(",").map((o) => o.trim()).filter(Boolean) : [],
      x: 50,
      y: 50,
      width: fieldType === "checkbox" ? 20 : 200,
      height: fieldType === "checkbox" ? 20 : 30,
    };

    if (editingIndex !== null) {
      setFields((prev) => prev.map((f, i) => (i === editingIndex ? newField : f)));
      resetForm();
    } else {
      setFields((prev) => [...prev, newField]);
      resetForm();
    }
  };

  const handleEditField = (index) => {
    const field = fields[index];
    setFieldType(field.type);
    setFieldName(field.name);
    setFieldDefaultValue(field.defaultValue || "");
    setFieldOptions(field.type === "dropdown" ? (field.options || []).join(", ") : "");
    setEditingIndex(index);
  };

  const handleDeleteField = (index) => {
    setFields((prev) => prev.filter((_, i) => i !== index));
    if (editingIndex === index) resetForm();
  };

  const handleApplyAll = async () => {
    if (fields.length === 0 || !pdfData) return;
    setApplying(true);
    try {
      let currentPdf = pdfData;
      for (const field of fields) {
        currentPdf = await addFormField(currentPdf, pageIndex, field);
      }
      onPdfDataChange(currentPdf);
      setFields([]);
      resetForm();
      onClose();
    } catch (err) {
      setError("Failed to add fields: " + err.message);
    } finally {
      setApplying(false);
    }
  };

  const typeIcon = (type) => {
    switch (type) {
      case "text": return <TextCursorInput className="h-3 w-3" />;
      case "checkbox": return <CheckSquare className="h-3 w-3" />;
      case "dropdown": return <ChevronDown className="h-3 w-3" />;
      default: return null;
    }
  };

  const typeLabel = (type) => {
    switch (type) {
      case "text": return "Text Input";
      case "checkbox": return "Checkbox";
      case "dropdown": return "Dropdown";
      default: return type;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-[440px] max-h-[85vh] overflow-y-auto rounded-xl border theme-border-strong theme-surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold theme-text">Form Field Creator</h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Field type selector */}
        <div className="mb-3">
          <label className="text-[11px] theme-text-2 mb-1 block">Field Type</label>
          <div className="flex gap-2">
            {["text", "checkbox", "dropdown"].map((t) => (
              <button
                key={t}
                onClick={() => setFieldType(t)}
                className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs ${
                  fieldType === t ? "bg-blue-600 text-white" : "theme-surface-2 theme-text-2"
                }`}
              >
                {typeIcon(t)}
                {typeLabel(t)}
              </button>
            ))}
          </div>
        </div>

        {/* Field name */}
        <div className="mb-3">
          <label className="text-[11px] theme-text-2 mb-1 block">Field Name</label>
          <input
            type="text"
            value={fieldName}
            onChange={(e) => setFieldName(e.target.value)}
            placeholder="e.g. full_name, email, agree_terms"
            className="w-full rounded border theme-border-strong theme-surface-2 px-3 py-1.5 text-xs theme-text placeholder:theme-text-muted focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {/* Default value */}
        {fieldType !== "checkbox" && (
          <div className="mb-3">
            <label className="text-[11px] theme-text-2 mb-1 block">Default Value</label>
            <input
              type="text"
              value={fieldDefaultValue}
              onChange={(e) => setFieldDefaultValue(e.target.value)}
              placeholder={fieldType === "dropdown" ? "Default selected option" : "Default text..."}
              className="w-full rounded border theme-border-strong theme-surface-2 px-3 py-1.5 text-xs theme-text placeholder:theme-text-muted focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        )}

        {/* Dropdown options */}
        {fieldType === "dropdown" && (
          <div className="mb-3">
            <label className="text-[11px] theme-text-2 mb-1 block">Options (comma-separated)</label>
            <input
              type="text"
              value={fieldOptions}
              onChange={(e) => setFieldOptions(e.target.value)}
              placeholder="Option A, Option B, Option C"
              className="w-full rounded border theme-border-strong theme-surface-2 px-3 py-1.5 text-xs theme-text placeholder:theme-text-muted focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        )}

        {/* Position/size fields */}
        <div className="mb-3">
          <p className="text-[10px] theme-text-muted">
            Fields are placed at default position (50, 50). You can adjust position after adding.
          </p>
        </div>

        {error && (
          <p className="text-[11px] text-red-400 mb-3">{error}</p>
        )}

        <button
          onClick={handleStartPlacing}
          className="w-full rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500 flex items-center justify-center gap-1.5 mb-4"
        >
          <Plus className="h-3 w-3" />
          {editingIndex !== null ? "Update Field" : "Add Field"}
        </button>

        {/* Divider */}
        {fields.length > 0 && <div className="border-t theme-border-strong mb-3" />}

        {/* List of added fields */}
        {fields.length > 0 && (
          <div className="mb-4">
            <label className="text-[11px] font-medium theme-text-2 mb-2 block uppercase tracking-wider">
              Pending Fields ({fields.length})
            </label>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {fields.map((field, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded border theme-border p-2"
                >
                  <div className="flex items-center gap-2">
                    {typeIcon(field.type)}
                    <div>
                      <span className="text-xs theme-text font-medium">{field.name}</span>
                      <span className="text-[10px] theme-text-muted ml-2">{typeLabel(field.type)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleEditField(i)}
                      className="p-1 rounded theme-hover theme-text-muted hover:theme-text"
                      title="Edit"
                    >
                      <Edit3 className="h-3 w-3" />
                    </button>
                    <button
                      onClick={() => handleDeleteField(i)}
                      className="p-1 rounded theme-hover text-red-400 hover:text-red-300"
                      title="Delete"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Apply button */}
        {fields.length > 0 && (
          <button
            onClick={handleApplyAll}
            disabled={applying}
            className="w-full rounded bg-green-600 py-2 text-xs font-medium text-white hover:bg-green-500 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {applying ? "Applying..." : `Apply ${fields.length} Field${fields.length !== 1 ? "s" : ""} to PDF`}
          </button>
        )}
      </div>
    </div>
  );
}
