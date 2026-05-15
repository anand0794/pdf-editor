import { useState, useEffect, useCallback } from "react";
import { X, Table, Copy, Check, Braces, FileSpreadsheet, Loader2 } from "lucide-react";

export default function TableDetector({ isOpen, onClose, pageText }) {
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingCell, setEditingCell] = useState(null);
  const [copiedFormat, setCopiedFormat] = useState(null);

  const detectTables = useCallback((text) => {
    if (!text || text.trim().length === 0) return [];

    const lines = text.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
    if (lines.length < 2) return [];

    const detectedTables = [];

    // Strategy 1: Tab-separated values
    const tabLines = lines.filter((l) => l.includes("\t"));
    if (tabLines.length >= 2) {
      const rows = tabLines.map((l) => l.split("\t").map((c) => c.trim()));
      const maxCols = Math.max(...rows.map((r) => r.length));
      if (maxCols >= 2) {
        const normalized = rows.map((r) => {
          while (r.length < maxCols) r.push("");
          return r;
        });
        detectedTables.push({
          id: "tab-" + Date.now(),
          method: "Tab-separated",
          headers: normalized[0],
          rows: normalized.slice(1),
        });
      }
    }

    // Strategy 2: Pipe-separated values (markdown-style tables)
    const pipeLines = lines.filter((l) => l.includes("|") && !l.match(/^[\s|:-]+$/));
    if (pipeLines.length >= 2) {
      const rows = pipeLines.map((l) =>
        l.split("|").map((c) => c.trim()).filter((c) => c.length > 0)
      );
      const maxCols = Math.max(...rows.map((r) => r.length));
      if (maxCols >= 2) {
        const normalized = rows.map((r) => {
          while (r.length < maxCols) r.push("");
          return r;
        });
        detectedTables.push({
          id: "pipe-" + Date.now(),
          method: "Pipe-separated",
          headers: normalized[0],
          rows: normalized.slice(1),
        });
      }
    }

    // Strategy 3: Comma-separated values
    const commaLines = lines.filter((l) => (l.match(/,/g) || []).length >= 2);
    if (commaLines.length >= 2) {
      const firstCommaCount = (commaLines[0].match(/,/g) || []).length;
      const consistent = commaLines.filter(
        (l) => Math.abs((l.match(/,/g) || []).length - firstCommaCount) <= 1
      );
      if (consistent.length >= 2) {
        const rows = consistent.map((l) => {
          // Simple CSV parse (handles basic quoting)
          const cells = [];
          let current = "";
          let inQuotes = false;
          for (let i = 0; i < l.length; i++) {
            const ch = l[i];
            if (ch === '"') {
              inQuotes = !inQuotes;
            } else if (ch === "," && !inQuotes) {
              cells.push(current.trim());
              current = "";
            } else {
              current += ch;
            }
          }
          cells.push(current.trim());
          return cells;
        });
        const maxCols = Math.max(...rows.map((r) => r.length));
        if (maxCols >= 3) {
          const normalized = rows.map((r) => {
            while (r.length < maxCols) r.push("");
            return r;
          });
          detectedTables.push({
            id: "csv-" + Date.now(),
            method: "Comma-separated",
            headers: normalized[0],
            rows: normalized.slice(1),
          });
        }
      }
    }

    // Strategy 4: Consistently-spaced columns (fixed-width)
    if (detectedTables.length === 0 && lines.length >= 3) {
      // Look for lines with multiple whitespace gaps (2+ spaces)
      const spacedLines = lines.filter((l) => (l.match(/\s{2,}/g) || []).length >= 1);
      if (spacedLines.length >= 3) {
        const rows = spacedLines.map((l) =>
          l.split(/\s{2,}/).map((c) => c.trim()).filter((c) => c.length > 0)
        );
        // Filter rows with consistent column counts
        const colCounts = rows.map((r) => r.length);
        const modeCount = colCounts.sort((a, b) =>
          colCounts.filter((v) => v === a).length - colCounts.filter((v) => v === b).length
        ).pop();
        const consistentRows = rows.filter((r) => r.length === modeCount);
        if (consistentRows.length >= 3 && modeCount >= 2) {
          detectedTables.push({
            id: "space-" + Date.now(),
            method: "Fixed-width columns",
            headers: consistentRows[0],
            rows: consistentRows.slice(1),
          });
        }
      }
    }

    return detectedTables;
  }, []);

  useEffect(() => {
    if (isOpen && pageText) {
      setLoading(true);
      // Small delay so the UI has time to show the loading state
      const timer = setTimeout(() => {
        const detected = detectTables(pageText);
        setTables(detected);
        setLoading(false);
      }, 100);
      return () => clearTimeout(timer);
    }
    if (!isOpen) {
      setTables([]);
      setEditingCell(null);
      setCopiedFormat(null);
    }
  }, [isOpen, pageText, detectTables]);

  const updateCell = useCallback((tableIdx, rowIdx, colIdx, value) => {
    setTables((prev) =>
      prev.map((t, ti) => {
        if (ti !== tableIdx) return t;
        if (rowIdx === -1) {
          // Editing header
          const headers = [...t.headers];
          headers[colIdx] = value;
          return { ...t, headers };
        }
        const rows = t.rows.map((r, ri) => {
          if (ri !== rowIdx) return r;
          const newRow = [...r];
          newRow[colIdx] = value;
          return newRow;
        });
        return { ...t, rows };
      })
    );
  }, []);

  const tableToCSV = useCallback((table) => {
    const escape = (v) => {
      if (v.includes(",") || v.includes('"') || v.includes("\n")) {
        return '"' + v.replace(/"/g, '""') + '"';
      }
      return v;
    };
    const headerLine = table.headers.map(escape).join(",");
    const dataLines = table.rows.map((r) => r.map(escape).join(","));
    return [headerLine, ...dataLines].join("\n");
  }, []);

  const tableToJSON = useCallback((table) => {
    const data = table.rows.map((row) => {
      const obj = {};
      table.headers.forEach((h, i) => {
        obj[h || `col_${i + 1}`] = row[i] || "";
      });
      return obj;
    });
    return JSON.stringify(data, null, 2);
  }, []);

  const handleCopy = useCallback(async (table, format) => {
    const text = format === "csv" ? tableToCSV(table) : tableToJSON(table);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFormat(format);
      setTimeout(() => setCopiedFormat(null), 1500);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  }, [tableToCSV, tableToJSON]);

  if (!isOpen) return null;

  return (
    <div className="dialog-backdrop">
      <div className="dialog-card w-[600px] max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold theme-text flex items-center gap-2">
            <Table className="h-4 w-4" />
            Table Detection
          </h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading && (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin theme-text-muted mb-2" />
            <p className="text-xs theme-text-muted">Analyzing page text for tables...</p>
          </div>
        )}

        {!loading && tables.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12">
            <Table className="h-6 w-6 theme-text-muted mb-2" />
            <p className="text-xs theme-text-muted">
              No table patterns detected on this page.
            </p>
            <p className="text-[10px] theme-text-muted mt-1">
              Detection works best with tab, pipe, comma, or space-separated data.
            </p>
          </div>
        )}

        {!loading && tables.length > 0 && (
          <div className="flex-1 overflow-y-auto space-y-4 -mx-1 px-1">
            {tables.map((table, tableIdx) => (
              <div key={table.id} className="rounded-lg border theme-border theme-surface-2">
                {/* Table header */}
                <div className="flex items-center justify-between px-3 py-2 border-b theme-border">
                  <div>
                    <span className="text-xs font-medium theme-text">
                      Table {tableIdx + 1}
                    </span>
                    <span className="ml-2 text-[10px] theme-text-muted">
                      {table.rows.length} rows x {table.headers.length} cols &middot; {table.method}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleCopy(table, "csv")}
                      className="flex items-center gap-1 rounded px-2 py-1 text-[10px] theme-text-2 hover:theme-surface-2 border theme-border"
                      title="Copy as CSV"
                    >
                      {copiedFormat === "csv" ? (
                        <Check className="h-3 w-3 text-green-400" />
                      ) : (
                        <FileSpreadsheet className="h-3 w-3" />
                      )}
                      CSV
                    </button>
                    <button
                      onClick={() => handleCopy(table, "json")}
                      className="flex items-center gap-1 rounded px-2 py-1 text-[10px] theme-text-2 hover:theme-surface-2 border theme-border"
                      title="Copy as JSON"
                    >
                      {copiedFormat === "json" ? (
                        <Check className="h-3 w-3 text-green-400" />
                      ) : (
                        <Braces className="h-3 w-3" />
                      )}
                      JSON
                    </button>
                  </div>
                </div>

                {/* Editable table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr>
                        {table.headers.map((h, ci) => (
                          <th
                            key={ci}
                            className="border-b border-r theme-border px-2 py-1.5 text-left font-medium theme-text bg-black/5"
                          >
                            {editingCell?.tableIdx === tableIdx &&
                            editingCell?.rowIdx === -1 &&
                            editingCell?.colIdx === ci ? (
                              <input
                                autoFocus
                                value={h}
                                onChange={(e) => updateCell(tableIdx, -1, ci, e.target.value)}
                                onBlur={() => setEditingCell(null)}
                                onKeyDown={(e) => e.key === "Enter" && setEditingCell(null)}
                                className="w-full bg-transparent outline-none theme-text text-xs font-medium"
                              />
                            ) : (
                              <span
                                className="cursor-text"
                                onClick={() =>
                                  setEditingCell({ tableIdx, rowIdx: -1, colIdx: ci })
                                }
                              >
                                {h || " "}
                              </span>
                            )}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {table.rows.map((row, ri) => (
                        <tr key={ri} className="hover:bg-blue-500/5">
                          {row.map((cell, ci) => (
                            <td
                              key={ci}
                              className="border-b border-r theme-border px-2 py-1 theme-text-2"
                            >
                              {editingCell?.tableIdx === tableIdx &&
                              editingCell?.rowIdx === ri &&
                              editingCell?.colIdx === ci ? (
                                <input
                                  autoFocus
                                  value={cell}
                                  onChange={(e) =>
                                    updateCell(tableIdx, ri, ci, e.target.value)
                                  }
                                  onBlur={() => setEditingCell(null)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") setEditingCell(null);
                                    if (e.key === "Tab") {
                                      e.preventDefault();
                                      const nextCol = ci + 1 < row.length ? ci + 1 : 0;
                                      const nextRow = nextCol === 0 ? ri + 1 : ri;
                                      if (nextRow < table.rows.length) {
                                        setEditingCell({
                                          tableIdx,
                                          rowIdx: nextRow,
                                          colIdx: nextCol,
                                        });
                                      } else {
                                        setEditingCell(null);
                                      }
                                    }
                                  }}
                                  className="w-full bg-transparent outline-none theme-text text-xs"
                                />
                              ) : (
                                <span
                                  className="cursor-text"
                                  onClick={() =>
                                    setEditingCell({ tableIdx, rowIdx: ri, colIdx: ci })
                                  }
                                >
                                  {cell || " "}
                                </span>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 pt-3 border-t theme-border-strong">
          <button
            onClick={onClose}
            className="w-full rounded border theme-border py-2 text-xs font-medium theme-text-2 hover:theme-surface-2"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
