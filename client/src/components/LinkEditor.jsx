import { useState, useEffect, useCallback } from "react";
import { X, Link, Plus, Trash2, ExternalLink, Loader2 } from "lucide-react";
import { PDFDocument, PDFName, PDFArray, PDFDict, PDFNumber, PDFString } from "pdf-lib";

export default function LinkEditor({ isOpen, onClose, pdfData, pageIndex, onPdfDataChange }) {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [addMode, setAddMode] = useState(false);
  const [newLink, setNewLink] = useState({ x: 50, y: 50, width: 150, height: 20, url: "" });

  // Scan existing link annotations on current page
  const scanLinks = useCallback(async () => {
    if (!pdfData) return;
    setLoading(true);
    try {
      const pdfDoc = await PDFDocument.load(pdfData);
      const page = pdfDoc.getPage(pageIndex);
      const { height: pageH } = page.getSize();
      const annotsRef = page.node.get(PDFName.of("Annots"));
      const found = [];

      if (annotsRef) {
        const context = pdfDoc.context;
        const annots = context.lookup(annotsRef);
        if (annots instanceof PDFArray) {
          for (let i = 0; i < annots.size(); i++) {
            const annotRef = annots.get(i);
            const annot = context.lookup(annotRef);
            if (!(annot instanceof PDFDict)) continue;

            const subtype = annot.get(PDFName.of("Subtype"));
            if (!subtype || subtype.toString() !== "/Link") continue;

            const rectArr = annot.get(PDFName.of("Rect"));
            let rect = { x: 0, y: 0, width: 0, height: 0 };
            if (rectArr instanceof PDFArray) {
              const x1 = rectArr.get(0)?.value?.() ?? rectArr.get(0)?.numberValue ?? 0;
              const y1 = rectArr.get(1)?.value?.() ?? rectArr.get(1)?.numberValue ?? 0;
              const x2 = rectArr.get(2)?.value?.() ?? rectArr.get(2)?.numberValue ?? 0;
              const y2 = rectArr.get(3)?.value?.() ?? rectArr.get(3)?.numberValue ?? 0;
              rect = {
                x: typeof x1 === 'function' ? x1() : (typeof x1 === 'number' ? x1 : parseFloat(String(x1)) || 0),
                y: typeof y1 === 'function' ? y1() : (typeof y1 === 'number' ? y1 : parseFloat(String(y1)) || 0),
                width: Math.abs((typeof x2 === 'function' ? x2() : (typeof x2 === 'number' ? x2 : parseFloat(String(x2)) || 0)) - (typeof x1 === 'function' ? x1() : (typeof x1 === 'number' ? x1 : parseFloat(String(x1)) || 0))),
                height: Math.abs((typeof y2 === 'function' ? y2() : (typeof y2 === 'number' ? y2 : parseFloat(String(y2)) || 0)) - (typeof y1 === 'function' ? y1() : (typeof y1 === 'number' ? y1 : parseFloat(String(y1)) || 0))),
              };
            }

            let url = "";
            const action = annot.get(PDFName.of("A"));
            if (action) {
              const actionDict = context.lookup(action);
              if (actionDict instanceof PDFDict) {
                const uri = actionDict.get(PDFName.of("URI"));
                if (uri) {
                  const uriStr = uri.toString();
                  url = uriStr.startsWith("(") ? uriStr.slice(1, -1) : uriStr;
                }
              }
            }

            found.push({
              index: i,
              url,
              rect,
              displayY: Math.round(pageH - rect.y - rect.height),
            });
          }
        }
      }

      setLinks(found);
    } catch (err) {
      console.error("Failed to scan links:", err);
    } finally {
      setLoading(false);
    }
  }, [pdfData, pageIndex]);

  useEffect(() => {
    if (isOpen) {
      scanLinks();
    }
    if (!isOpen) {
      setLinks([]);
      setAddMode(false);
      setNewLink({ x: 50, y: 50, width: 150, height: 20, url: "" });
    }
  }, [isOpen, scanLinks]);

  const handleAddLink = useCallback(async () => {
    if (!pdfData || !newLink.url.trim() || !onPdfDataChange) return;
    setLoading(true);
    try {
      const pdfDoc = await PDFDocument.load(pdfData);
      const page = pdfDoc.getPage(pageIndex);
      const { height: pageH } = page.getSize();

      const x1 = newLink.x;
      const y1 = pageH - newLink.y - newLink.height;
      const x2 = newLink.x + newLink.width;
      const y2 = pageH - newLink.y;

      let urlStr = newLink.url.trim();
      if (!/^https?:\/\//i.test(urlStr)) {
        urlStr = "https://" + urlStr;
      }

      const context = pdfDoc.context;

      const actionDict = context.obj({
        Type: "Action",
        S: "URI",
        URI: PDFString.of(urlStr),
      });

      const linkAnnot = context.obj({
        Type: "Annot",
        Subtype: "Link",
        Rect: [x1, y1, x2, y2],
        Border: [0, 0, 0],
        C: [0, 0, 1],
        A: actionDict,
      });

      const linkRef = context.register(linkAnnot);

      const annotsRef = page.node.get(PDFName.of("Annots"));
      if (annotsRef) {
        const annots = context.lookup(annotsRef);
        if (annots instanceof PDFArray) {
          annots.push(linkRef);
        }
      } else {
        const annotsArray = context.obj([linkRef]);
        page.node.set(PDFName.of("Annots"), annotsArray);
      }

      const savedBytes = await pdfDoc.save();
      onPdfDataChange(new Uint8Array(savedBytes));
      setAddMode(false);
      setNewLink({ x: 50, y: 50, width: 150, height: 20, url: "" });
    } catch (err) {
      console.error("Failed to add link:", err);
    } finally {
      setLoading(false);
    }
  }, [pdfData, pageIndex, newLink, onPdfDataChange]);

  const handleDeleteLink = useCallback(async (linkIndex) => {
    if (!pdfData || !onPdfDataChange) return;
    setLoading(true);
    try {
      const pdfDoc = await PDFDocument.load(pdfData);
      const page = pdfDoc.getPage(pageIndex);
      const annotsRef = page.node.get(PDFName.of("Annots"));

      if (annotsRef) {
        const context = pdfDoc.context;
        const annots = context.lookup(annotsRef);
        if (annots instanceof PDFArray) {
          // Find the actual index of link annotations (not all annots are links)
          let linkCount = 0;
          for (let i = 0; i < annots.size(); i++) {
            const annotObj = context.lookup(annots.get(i));
            if (annotObj instanceof PDFDict) {
              const subtype = annotObj.get(PDFName.of("Subtype"));
              if (subtype && subtype.toString() === "/Link") {
                if (linkCount === linkIndex) {
                  annots.remove(i);
                  break;
                }
                linkCount++;
              }
            }
          }
        }
      }

      const savedBytes = await pdfDoc.save();
      onPdfDataChange(new Uint8Array(savedBytes));
    } catch (err) {
      console.error("Failed to delete link:", err);
    } finally {
      setLoading(false);
    }
  }, [pdfData, pageIndex, onPdfDataChange]);

  if (!isOpen) return null;

  return (
    <div className="dialog-backdrop">
      <div className="dialog-card w-[440px] max-h-[75vh] flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold theme-text flex items-center gap-2">
            <Link className="h-4 w-4" />
            Link Editor
            <span className="text-[10px] font-normal theme-text-muted">Page {pageIndex + 1}</span>
          </h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin theme-text-muted" />
          </div>
        )}

        {/* Existing links */}
        {!loading && (
          <div className="flex-1 overflow-y-auto -mx-1 px-1 space-y-2 mb-3">
            {links.length === 0 && !addMode && (
              <p className="text-xs theme-text-muted text-center py-6">
                No link annotations found on this page.
              </p>
            )}
            {links.map((link, idx) => (
              <div key={idx} className="rounded-lg border theme-border theme-surface-2 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 mb-1">
                      <ExternalLink className="h-3 w-3 theme-text-muted shrink-0" />
                      <span className="text-xs theme-text truncate" title={link.url}>
                        {link.url || "(no URL)"}
                      </span>
                    </div>
                    <p className="text-[10px] theme-text-muted">
                      Position: ({Math.round(link.rect.x)}, {link.displayY}) &middot;
                      {" "}{Math.round(link.rect.width)} x {Math.round(link.rect.height)} pt
                    </p>
                  </div>
                  <button
                    onClick={() => handleDeleteLink(idx)}
                    className="shrink-0 rounded p-1 text-red-400 hover:bg-red-500/10"
                    title="Delete link"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Add link form */}
        {addMode && (
          <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-3 mb-3 space-y-2">
            <h4 className="text-[11px] font-medium theme-text">New Link</h4>
            <div className="space-y-1.5">
              <label className="text-[10px] theme-text-muted">URL</label>
              <input
                type="text"
                value={newLink.url}
                onChange={(e) => setNewLink((p) => ({ ...p, url: e.target.value }))}
                placeholder="https://example.com"
                className="w-full rounded border theme-border theme-surface-2 px-2 py-1.5 text-xs theme-text placeholder:theme-text-muted outline-none focus:ring-1 focus:ring-blue-500"
                autoFocus
              />
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[
                { key: "x", label: "X" },
                { key: "y", label: "Y" },
                { key: "width", label: "Width" },
                { key: "height", label: "Height" },
              ].map(({ key, label }) => (
                <div key={key} className="space-y-0.5">
                  <label className="text-[10px] theme-text-muted">{label} (pt)</label>
                  <input
                    type="number"
                    min="0"
                    value={newLink[key]}
                    onChange={(e) => setNewLink((p) => ({ ...p, [key]: Math.max(0, Number(e.target.value) || 0) }))}
                    className="w-full rounded border theme-border theme-surface-2 px-2 py-1 text-xs theme-text outline-none"
                  />
                </div>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => { setAddMode(false); setNewLink({ x: 50, y: 50, width: 150, height: 20, url: "" }); }}
                className="flex-1 rounded border theme-border py-1.5 text-xs theme-text-2 hover:theme-surface-2"
              >
                Cancel
              </button>
              <button
                onClick={handleAddLink}
                disabled={!newLink.url.trim() || loading}
                className="flex-1 rounded bg-blue-600 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Add Link
              </button>
            </div>
          </div>
        )}

        {/* Footer actions */}
        <div className="flex gap-2 pt-3 border-t theme-border-strong">
          {!addMode && (
            <button
              onClick={() => setAddMode(true)}
              className="flex-1 flex items-center justify-center gap-1.5 rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500"
            >
              <Plus className="h-3 w-3" />
              Add Link
            </button>
          )}
          <button
            onClick={onClose}
            className={`${addMode ? "w-full" : "flex-1"} rounded border theme-border py-2 text-xs font-medium theme-text-2 hover:theme-surface-2`}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
