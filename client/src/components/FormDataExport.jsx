import { useState, useEffect } from "react";
import { X, Download, FileJson, FileSpreadsheet, Copy, Check, AlertCircle } from "lucide-react";
import { getFormData } from "../utils/pdfOperations";

export default function FormDataExport({ isOpen, onClose, pdfData }) {
  const [formData, setFormData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen || !pdfData) return;
    setLoading(true);
    setError("");
    getFormData(pdfData)
      .then((data) => {
        setFormData(data);
        setLoading(false);
      })
      .catch((err) => {
        setError("Failed to read form data: " + err.message);
        setFormData([]);
        setLoading(false);
      });
  }, [isOpen, pdfData]);

  if (!isOpen) return null;

  const downloadFile = (content, filename, mimeType) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportCSV = () => {
    if (formData.length === 0) return;
    const header = "Field Name,Type,Value";
    const rows = formData.map((f) => {
      const escapeCsv = (v) => {
        const str = String(v ?? "");
        return str.includes(",") || str.includes('"') || str.includes("\n")
          ? `"${str.replace(/"/g, '""')}"`
          : str;
      };
      return `${escapeCsv(f.name)},${escapeCsv(f.type)},${escapeCsv(f.value)}`;
    });
    downloadFile([header, ...rows].join("\n"), "form-data.csv", "text/csv");
  };

  const handleExportJSON = () => {
    if (formData.length === 0) return;
    const jsonContent = JSON.stringify(formData, null, 2);
    downloadFile(jsonContent, "form-data.json", "application/json");
  };

  const handleCopyToClipboard = async () => {
    if (formData.length === 0) return;
    const jsonContent = JSON.stringify(formData, null, 2);
    try {
      await navigator.clipboard.writeText(jsonContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement("textarea");
      textarea.value = jsonContent;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-[500px] max-h-[85vh] overflow-y-auto rounded-xl border theme-border-strong theme-surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold theme-text">Export Form Data</h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading && (
          <div className="py-8 text-center">
            <p className="text-xs theme-text-muted">Reading form fields...</p>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded border border-red-500/30 bg-red-500/10 p-3 mb-4">
            <AlertCircle className="h-4 w-4 text-red-400 flex-shrink-0" />
            <p className="text-xs text-red-400">{error}</p>
          </div>
        )}

        {!loading && !error && formData.length === 0 && (
          <div className="py-8 text-center">
            <p className="text-xs theme-text-muted">No form fields found in this PDF.</p>
          </div>
        )}

        {!loading && formData.length > 0 && (
          <>
            {/* Data table */}
            <div className="mb-4 rounded border theme-border overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="theme-surface-2">
                    <th className="text-left px-3 py-2 theme-text-2 font-medium">Field Name</th>
                    <th className="text-left px-3 py-2 theme-text-2 font-medium">Type</th>
                    <th className="text-left px-3 py-2 theme-text-2 font-medium">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {formData.map((field, i) => (
                    <tr key={i} className="border-t theme-border">
                      <td className="px-3 py-2 theme-text font-mono text-[11px]">{field.name}</td>
                      <td className="px-3 py-2 theme-text-muted">
                        <span className="inline-block rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] text-blue-400">
                          {field.type}
                        </span>
                      </td>
                      <td className="px-3 py-2 theme-text max-w-[160px] truncate" title={String(field.value ?? "")}>
                        {field.type === "checkbox" ? (field.value ? "Checked" : "Unchecked") : String(field.value ?? "")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-[10px] theme-text-muted mb-4">
              {formData.length} field{formData.length !== 1 ? "s" : ""} found
            </p>

            {/* Export buttons */}
            <div className="space-y-2">
              <button
                onClick={handleExportCSV}
                className="w-full rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500 flex items-center justify-center gap-1.5"
              >
                <FileSpreadsheet className="h-3 w-3" />
                Export as CSV
              </button>
              <button
                onClick={handleExportJSON}
                className="w-full rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500 flex items-center justify-center gap-1.5"
              >
                <FileJson className="h-3 w-3" />
                Export as JSON
              </button>
              <button
                onClick={handleCopyToClipboard}
                className="w-full rounded border theme-border-strong py-2 text-xs font-medium theme-text hover:theme-surface-2 flex items-center justify-center gap-1.5"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-green-400" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy to Clipboard
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
