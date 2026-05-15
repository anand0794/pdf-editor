import { useState, useRef, useCallback } from "react";
import { X, Upload, FileText, Download, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { replaceTextInContent } from "../utils/pdfContentEditor";
import { PDFDocument, PDFName, PDFArray } from "pdf-lib";
import pako from "pako";

function parseCSV(text) {
  const rows = [];
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    if (!line.trim()) continue;
    const row = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < line.length && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          current += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(current.trim());
          current = "";
        } else {
          current += ch;
        }
      }
    }
    row.push(current.trim());
    rows.push(row);
  }
  return rows;
}

function findPlaceholders(text) {
  const regex = /\{\{([^}]+)\}\}/g;
  const placeholders = new Set();
  let match;
  while ((match = regex.exec(text)) !== null) {
    placeholders.add(match[1].trim());
  }
  return Array.from(placeholders);
}

async function extractPdfText(pdfData) {
  // Decompress content streams to find placeholders in real PDFs
  const pdfDoc = await PDFDocument.load(pdfData);
  const pageCount = pdfDoc.getPageCount();
  const textParts = [];

  for (let i = 0; i < pageCount; i++) {
    const page = pdfDoc.getPage(i);
    const ctx = pdfDoc.context;
    const contentsRef = page.node.get(PDFName.of("Contents"));
    if (!contentsRef) continue;

    const contentsObj = ctx.lookup(contentsRef);

    const decodeStream = (stream) => {
      const raw = stream.getContents();
      let decoded;
      try { decoded = pako.inflate(raw); }
      catch { decoded = raw; }
      return new TextDecoder("utf-8", { fatal: false }).decode(decoded);
    };

    if (contentsObj instanceof PDFArray) {
      for (let j = 0; j < contentsObj.size(); j++) {
        const ref = contentsObj.get(j);
        const stream = ctx.lookup(ref);
        if (stream?.getContents) textParts.push(decodeStream(stream));
      }
    } else if (contentsObj?.getContents) {
      textParts.push(decodeStream(contentsObj));
    }
  }

  return textParts.join("\n");
}

export default function MailMerge({ isOpen, onClose, pdfData }) {
  const [step, setStep] = useState(1);
  const [csvText, setCsvText] = useState("");
  const [parsedData, setParsedData] = useState(null);
  const [headers, setHeaders] = useState([]);
  const [placeholders, setPlaceholders] = useState([]);
  const [mapping, setMapping] = useState({});
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [outputMode, setOutputMode] = useState("individual");
  const fileRef = useRef(null);

  const reset = () => {
    setStep(1);
    setCsvText("");
    setParsedData(null);
    setHeaders([]);
    setPlaceholders([]);
    setMapping({});
    setGenerating(false);
    setProgress(0);
    setResults(null);
    setError("");
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCsvText(ev.target.result);
    };
    reader.readAsText(file);
  };

  const handleParseCSV = useCallback(async () => {
    setError("");
    if (!csvText.trim()) {
      setError("Please provide CSV data");
      return;
    }

    const rows = parseCSV(csvText);
    if (rows.length < 2) {
      setError("CSV must have at least a header row and one data row");
      return;
    }

    const hdrs = rows[0];
    const data = rows.slice(1);
    setHeaders(hdrs);
    setParsedData(data);

    // Find placeholders in PDF
    const rawText = await extractPdfText(pdfData);
    const found = findPlaceholders(rawText);
    setPlaceholders(found);

    // Auto-map by matching header names to placeholder names
    const autoMap = {};
    for (const ph of found) {
      const matchIdx = hdrs.findIndex(
        (h) => h.toLowerCase().replace(/[^a-z0-9]/g, "") === ph.toLowerCase().replace(/[^a-z0-9]/g, "")
      );
      if (matchIdx >= 0) {
        autoMap[ph] = matchIdx;
      }
    }
    setMapping(autoMap);
    setStep(2);
  }, [csvText, pdfData]);

  const handleGenerate = useCallback(async () => {
    if (!parsedData || !pdfData) return;
    setGenerating(true);
    setProgress(0);
    setError("");

    try {
      const generatedPdfs = [];
      const totalRows = parsedData.length;

      for (let rowIdx = 0; rowIdx < totalRows; rowIdx++) {
        const row = parsedData[rowIdx];
        let currentPdf = pdfData;

        // Replace each placeholder in all pages
        const pdfDoc = await PDFDocument.load(currentPdf);
        const pageCount = pdfDoc.getPageCount();

        for (const placeholder of placeholders) {
          const colIdx = mapping[placeholder];
          if (colIdx === undefined || colIdx === null || colIdx === -1) continue;
          const value = row[colIdx] || "";
          const searchStr = `{{${placeholder}}}`;

          // Try to replace in each page
          for (let pageIdx = 0; pageIdx < pageCount; pageIdx++) {
            try {
              currentPdf = await replaceTextInContent(currentPdf, pageIdx, searchStr, value, null);
            } catch {
              // Placeholder may not exist on this page, skip
            }
          }
        }

        generatedPdfs.push({
          name: `output_${rowIdx + 1}.pdf`,
          data: new Uint8Array(currentPdf),
        });

        setProgress(Math.round(((rowIdx + 1) / totalRows) * 100));
      }

      setResults(generatedPdfs);
      setStep(3);
    } catch (err) {
      setError(`Generation failed: ${err.message}`);
    } finally {
      setGenerating(false);
    }
  }, [parsedData, pdfData, placeholders, mapping]);

  const handleDownloadAll = useCallback(async () => {
    if (!results || results.length === 0) return;

    if (outputMode === "merged") {
      // Merge all PDFs into one
      const mergedDoc = await PDFDocument.create();
      for (const result of results) {
        const srcDoc = await PDFDocument.load(result.data);
        const pages = await mergedDoc.copyPages(srcDoc, srcDoc.getPageIndices());
        pages.forEach((p) => mergedDoc.addPage(p));
      }
      const mergedBytes = await mergedDoc.save();
      downloadFile(new Uint8Array(mergedBytes), "mail_merge_output.pdf");
    } else {
      // Download individually
      for (const result of results) {
        downloadFile(result.data, result.name);
        // Small delay to avoid browser blocking multiple downloads
        await new Promise((r) => setTimeout(r, 200));
      }
    }
  }, [results, outputMode]);

  const downloadFile = (data, filename) => {
    const blob = new Blob([data], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-[650px] max-h-[85vh] overflow-y-auto rounded-xl border theme-border-strong theme-surface p-5">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold theme-text">Mail Merge</h3>
          <button onClick={handleClose} className="theme-text-muted hover:theme-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step indicators */}
        <div className="flex items-center gap-2 mb-5">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-1.5">
              <div
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${
                  step >= s ? "bg-blue-600 text-white" : "theme-surface-2 theme-text-muted"
                }`}
              >
                {step > s ? <CheckCircle2 className="h-3.5 w-3.5" /> : s}
              </div>
              <span className={`text-[11px] ${step >= s ? "theme-text" : "theme-text-muted"}`}>
                {s === 1 ? "Upload CSV" : s === 2 ? "Map Fields" : "Download"}
              </span>
              {s < 3 && <div className="w-8 h-px theme-border mx-1" />}
            </div>
          ))}
        </div>

        {/* Step 1: Upload CSV */}
        {step === 1 && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input ref={fileRef} type="file" accept=".csv,.txt" onChange={handleFileUpload} className="hidden" />
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 rounded-lg theme-surface-2 px-3 py-2 text-xs theme-text-2 hover:theme-text"
              >
                <Upload className="h-3.5 w-3.5" /> Upload CSV File
              </button>
            </div>
            <div className="text-[10px] theme-text-muted">Or paste CSV data below:</div>
            <textarea
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="name,email,company&#10;John Doe,john@example.com,Acme Inc&#10;Jane Smith,jane@example.com,Widget Co"
              className="h-40 w-full rounded-lg theme-surface-2 px-3 py-2 text-xs theme-text font-mono outline-none resize-none"
            />
            {error && (
              <div className="flex items-center gap-1.5 text-[11px] text-red-400">
                <AlertCircle className="h-3.5 w-3.5" /> {error}
              </div>
            )}
            <div className="flex justify-end">
              <button
                onClick={handleParseCSV}
                disabled={!csvText.trim()}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs text-white hover:bg-blue-500 disabled:opacity-50"
              >
                Parse & Continue
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Map fields */}
        {step === 2 && (
          <div className="space-y-4">
            {/* Preview table */}
            <div>
              <h4 className="text-[11px] font-medium theme-text mb-2">
                CSV Preview (first 5 rows of {parsedData?.length || 0} total)
              </h4>
              <div className="overflow-x-auto rounded-lg border theme-border">
                <table className="w-full text-[10px]">
                  <thead>
                    <tr className="theme-surface-2">
                      {headers.map((h, i) => (
                        <th key={i} className="px-2 py-1.5 text-left font-medium theme-text">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parsedData?.slice(0, 5).map((row, ri) => (
                      <tr key={ri} className="border-t theme-border">
                        {row.map((cell, ci) => (
                          <td key={ci} className="px-2 py-1 theme-text-2 truncate max-w-[120px]">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Placeholders found */}
            <div>
              <h4 className="text-[11px] font-medium theme-text mb-2">
                Placeholders found in PDF ({placeholders.length})
              </h4>
              {placeholders.length === 0 ? (
                <div className="rounded-lg theme-surface-2 px-3 py-2 text-[11px] theme-text-muted">
                  No {"{{placeholder}}"} patterns found in PDF text. Placeholders should look like: {"{{name}}"}, {"{{email}}"}, etc.
                </div>
              ) : (
                <div className="space-y-2">
                  {placeholders.map((ph) => (
                    <div key={ph} className="flex items-center gap-2 rounded-lg theme-surface-2 px-3 py-2">
                      <span className="text-[11px] font-mono text-blue-400 min-w-[120px]">
                        {`{{${ph}}}`}
                      </span>
                      <span className="text-[10px] theme-text-muted mr-2">maps to</span>
                      <select
                        value={mapping[ph] ?? -1}
                        onChange={(e) => setMapping((prev) => ({ ...prev, [ph]: parseInt(e.target.value, 10) }))}
                        className="flex-1 rounded theme-surface px-2 py-1 text-[11px] theme-text outline-none border theme-border"
                      >
                        <option value={-1}>-- Not mapped --</option>
                        {headers.map((h, i) => (
                          <option key={i} value={i}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Output mode */}
            <div className="flex items-center gap-3">
              <span className="text-[11px] theme-text-2">Output:</span>
              <label className="flex items-center gap-1 text-[11px] theme-text cursor-pointer">
                <input
                  type="radio"
                  name="outputMode"
                  value="individual"
                  checked={outputMode === "individual"}
                  onChange={() => setOutputMode("individual")}
                  className="w-3 h-3"
                />
                Individual PDFs
              </label>
              <label className="flex items-center gap-1 text-[11px] theme-text cursor-pointer">
                <input
                  type="radio"
                  name="outputMode"
                  value="merged"
                  checked={outputMode === "merged"}
                  onChange={() => setOutputMode("merged")}
                  className="w-3 h-3"
                />
                Merged into one PDF
              </label>
            </div>

            {error && (
              <div className="flex items-center gap-1.5 text-[11px] text-red-400">
                <AlertCircle className="h-3.5 w-3.5" /> {error}
              </div>
            )}

            {/* Progress bar */}
            {generating && (
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" />
                  <span className="text-[11px] theme-text">Generating... {progress}%</span>
                </div>
                <div className="h-2 w-full rounded-full theme-surface-2 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-between">
              <button
                onClick={() => { setStep(1); setError(""); }}
                className="rounded-lg px-4 py-2 text-xs theme-text-2 theme-surface-2 hover:theme-text"
              >
                Back
              </button>
              <button
                onClick={handleGenerate}
                disabled={generating || placeholders.length === 0}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
                Generate ({parsedData?.length || 0} PDFs)
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Download */}
        {step === 3 && results && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-green-400">
              <CheckCircle2 className="h-5 w-5" />
              <span className="text-sm font-medium">
                Generated {results.length} PDF{results.length !== 1 ? "s" : ""} successfully!
              </span>
            </div>

            <div className="max-h-40 overflow-y-auto rounded-lg border theme-border">
              {results.map((r, i) => (
                <div key={i} className="flex items-center justify-between border-b theme-border px-3 py-2 last:border-b-0">
                  <span className="text-[11px] theme-text flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 text-blue-400" />
                    {r.name}
                  </span>
                  <span className="text-[10px] theme-text-muted">
                    {(r.data.length / 1024).toFixed(1)} KB
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-between">
              <button
                onClick={reset}
                className="rounded-lg px-4 py-2 text-xs theme-text-2 theme-surface-2 hover:theme-text"
              >
                Start Over
              </button>
              <button
                onClick={handleDownloadAll}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs text-white hover:bg-blue-500"
              >
                <Download className="h-3.5 w-3.5" />
                Download {outputMode === "merged" ? "Merged PDF" : `All (${results.length})`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
