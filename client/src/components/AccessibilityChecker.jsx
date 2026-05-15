import { useState, useEffect } from "react";
import { X, CheckCircle2, XCircle, AlertTriangle, Accessibility, Loader2 } from "lucide-react";
import { PDFDocument, PDFName, PDFDict, PDFArray } from "pdf-lib";

const STATUS = { PASS: "pass", FAIL: "fail", WARN: "warn" };

function StatusIcon({ status }) {
  if (status === STATUS.PASS) return <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />;
  if (status === STATUS.FAIL) return <XCircle className="h-3.5 w-3.5 text-red-500 shrink-0" />;
  return <AlertTriangle className="h-3.5 w-3.5 text-yellow-500 shrink-0" />;
}

async function runAccessibilityChecks(pdfData, pageText) {
  const checks = [];

  try {
    const pdfDoc = await PDFDocument.load(pdfData, { ignoreEncryption: true });
    const catalog = pdfDoc.catalog;

    // === DOCUMENT CATEGORY ===

    // 1. Document title
    const title = pdfDoc.getTitle();
    const hasTitle = !!title && title.trim().length > 0;
    checks.push({
      id: "doc-title",
      category: "Document",
      label: "Document title is set",
      status: hasTitle ? STATUS.PASS : STATUS.FAIL,
      detail: hasTitle ? `Title: "${title}"` : "No document title found.",
      recommendation: hasTitle ? null : "Set a descriptive document title in file properties. Screen readers use the title to identify the document.",
    });

    // 2. Language set
    const lang = catalog.get(PDFName.of("Lang"));
    let langValue = null;
    if (lang) {
      try {
        langValue = lang.toString().replace(/[()\/]/g, "");
      } catch {}
    }
    const hasLang = !!langValue && langValue.trim().length > 0;
    checks.push({
      id: "doc-language",
      category: "Document",
      label: "Document language specified",
      status: hasLang ? STATUS.PASS : STATUS.FAIL,
      detail: hasLang ? `Language: "${langValue}"` : "No language tag found in document catalog.",
      recommendation: hasLang ? null : "Set the document language (e.g., 'en-US') in the catalog. This helps screen readers use correct pronunciation.",
    });

    // 3. Display title preference
    const viewerPrefs = catalog.get(PDFName.of("ViewerPreferences"));
    let displayDocTitle = false;
    if (viewerPrefs) {
      let vpDict = viewerPrefs;
      try { vpDict = viewerPrefs instanceof PDFDict ? viewerPrefs : viewerPrefs.dereference(); } catch {}
      if (vpDict instanceof PDFDict) {
        const dt = vpDict.get(PDFName.of("DisplayDocTitle"));
        if (dt && dt.toString() === "true") displayDocTitle = true;
      }
    }
    checks.push({
      id: "doc-display-title",
      category: "Document",
      label: "Display document title in window",
      status: displayDocTitle ? STATUS.PASS : hasTitle ? STATUS.WARN : STATUS.FAIL,
      detail: displayDocTitle ? "ViewerPreferences set to display title." : "Window title shows filename instead of document title.",
      recommendation: displayDocTitle ? null : "Set ViewerPreferences.DisplayDocTitle to true so the window bar shows the title rather than the filename.",
    });

    // === STRUCTURE CATEGORY ===

    // 4. Tagged PDF (MarkInfo)
    const markInfo = catalog.get(PDFName.of("MarkInfo"));
    let isTagged = false;
    if (markInfo) {
      let miDict = markInfo;
      try { miDict = markInfo instanceof PDFDict ? markInfo : markInfo.dereference(); } catch {}
      if (miDict instanceof PDFDict) {
        const marked = miDict.get(PDFName.of("Marked"));
        if (marked && marked.toString() === "true") isTagged = true;
      }
    }
    checks.push({
      id: "struct-tagged",
      category: "Structure",
      label: "Document is tagged (MarkInfo)",
      status: isTagged ? STATUS.PASS : STATUS.FAIL,
      detail: isTagged ? "MarkInfo.Marked is true. Document has tag structure." : "Document is not tagged. No MarkInfo or Marked=false.",
      recommendation: isTagged ? null : "Add structure tags to the PDF. Tagged PDFs allow screen readers to understand document structure (headings, paragraphs, lists, tables).",
    });

    // 5. Structure tree root
    const structTreeRoot = catalog.get(PDFName.of("StructTreeRoot"));
    const hasStructTree = !!structTreeRoot;
    checks.push({
      id: "struct-tree",
      category: "Structure",
      label: "Structure tree present",
      status: hasStructTree ? STATUS.PASS : STATUS.FAIL,
      detail: hasStructTree ? "StructTreeRoot found in catalog." : "No StructTreeRoot in document catalog.",
      recommendation: hasStructTree ? null : "Add a StructTreeRoot with proper tag hierarchy. This defines the logical reading order.",
    });

    // 6. Heading structure in text content
    const text = pageText || "";
    const hasHeadingPatterns = /^(#{1,6}\s|\d+\.\s|[A-Z][A-Z\s]{3,}$)/m.test(text);
    const textLength = text.trim().length;
    checks.push({
      id: "struct-headings",
      category: "Structure",
      label: "Content has identifiable heading structure",
      status: hasHeadingPatterns ? STATUS.PASS : textLength > 200 ? STATUS.WARN : STATUS.PASS,
      detail: hasHeadingPatterns
        ? "Text content appears to have heading-like patterns."
        : textLength > 200
          ? "No obvious heading patterns detected in extracted text. Document may lack proper heading hierarchy."
          : "Document content is brief; heading structure may not be necessary.",
      recommendation: hasHeadingPatterns ? null : textLength > 200 ? "Ensure headings are properly tagged (H1, H2, etc.) for logical navigation. Long documents should have heading hierarchy." : null,
    });

    // 7. Tab order
    let hasTabOrder = true;
    const pageCount = pdfDoc.getPageCount();
    for (let i = 0; i < Math.min(pageCount, 5); i++) {
      const page = pdfDoc.getPage(i);
      const tabs = page.node.get(PDFName.of("Tabs"));
      if (!tabs) {
        hasTabOrder = false;
        break;
      }
    }
    checks.push({
      id: "struct-tab-order",
      category: "Structure",
      label: "Tab order defined for pages",
      status: hasTabOrder ? STATUS.PASS : STATUS.WARN,
      detail: hasTabOrder ? "Pages have tab order set." : "Some pages lack explicit tab order settings.",
      recommendation: hasTabOrder ? null : "Set the Tabs entry on each page to /S (structure order) to ensure logical tab navigation for keyboard users.",
    });

    // === CONTENT CATEGORY ===

    // 8. Images / XObjects check for alt text
    let xObjectCount = 0;
    let xObjectsWithAlt = 0;
    for (let i = 0; i < Math.min(pageCount, 10); i++) {
      const page = pdfDoc.getPage(i);
      const resources = page.node.get(PDFName.of("Resources"));
      if (resources instanceof PDFDict) {
        const xObjects = resources.get(PDFName.of("XObject"));
        if (xObjects instanceof PDFDict) {
          for (const [, xObjRef] of xObjects.entries()) {
            let xObj = xObjRef;
            try { xObj = xObjRef instanceof PDFDict ? xObjRef : xObjRef.dereference(); } catch {}
            if (xObj instanceof PDFDict) {
              const subtype = xObj.get(PDFName.of("Subtype"));
              if (subtype && subtype.toString() === "/Image") {
                xObjectCount++;
                // Check for associated alt text (rare in low-level PDF)
                const alt = xObj.get(PDFName.of("Alt"));
                if (alt) xObjectsWithAlt++;
              }
            }
          }
        }
      }
    }

    checks.push({
      id: "content-alt-text",
      category: "Content",
      label: "Images have alternative text",
      status: xObjectCount === 0 ? STATUS.PASS : xObjectsWithAlt === xObjectCount ? STATUS.PASS : STATUS.WARN,
      detail: xObjectCount === 0
        ? "No image XObjects found."
        : `Found ${xObjectCount} image(s). ${xObjectsWithAlt} have alt text attributes.`,
      recommendation: xObjectCount > 0 && xObjectsWithAlt < xObjectCount
        ? "Provide alternative text for all images. Decorative images should be marked as artifacts."
        : null,
    });

    // 9. Sufficient text content (not a scanned document without OCR)
    checks.push({
      id: "content-text",
      category: "Content",
      label: "Sufficient text content (not image-only)",
      status: textLength > 50 ? STATUS.PASS : textLength > 0 ? STATUS.WARN : STATUS.FAIL,
      detail: textLength > 50
        ? `Extracted ${textLength} characters of text content.`
        : textLength > 0
          ? `Only ${textLength} characters found. Document may be primarily image-based.`
          : "No extractable text found. This may be a scanned document without OCR.",
      recommendation: textLength <= 50
        ? "Run OCR on scanned pages to make text accessible to screen readers. Image-only PDFs are not accessible."
        : null,
    });

    // 10. Check for reading order / content stream presence
    let hasAnnots = false;
    for (let i = 0; i < Math.min(pageCount, 5); i++) {
      const page = pdfDoc.getPage(i);
      const annots = page.node.get(PDFName.of("Annots"));
      if (annots) {
        let annotArr = annots;
        try { annotArr = annots instanceof PDFArray ? annots : annots.dereference(); } catch {}
        if (annotArr instanceof PDFArray && annotArr.size() > 0) {
          hasAnnots = true;
          break;
        }
      }
    }

    if (hasAnnots) {
      checks.push({
        id: "content-annots",
        category: "Content",
        label: "Annotations accessible",
        status: STATUS.WARN,
        detail: "Document contains annotations. Verify they have accessible names and descriptions.",
        recommendation: "Ensure all form fields, links, and annotations have proper labels and tooltips for screen reader users.",
      });
    }

    // 11. Contrast (approximate from available info)
    checks.push({
      id: "content-contrast",
      category: "Content",
      label: "Color contrast considerations",
      status: STATUS.WARN,
      detail: "Color contrast cannot be fully verified programmatically from PDF structure alone.",
      recommendation: "Manually verify that text has sufficient contrast ratio (4.5:1 for normal text, 3:1 for large text) against backgrounds.",
    });

  } catch (err) {
    checks.push({
      id: "parse-error",
      category: "Document",
      label: "PDF parsing",
      status: STATUS.FAIL,
      detail: `Failed to analyze PDF: ${err.message}`,
      recommendation: "Ensure the PDF file is valid and not corrupted.",
    });
  }

  return checks;
}

export default function AccessibilityChecker({ isOpen, onClose, pdfData, pageText }) {
  const [checks, setChecks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [expandedCategory, setExpandedCategory] = useState(null);

  useEffect(() => {
    if (isOpen && pdfData) {
      setLoading(true);
      setChecks([]);
      runAccessibilityChecks(pdfData, pageText).then((results) => {
        setChecks(results);
        setLoading(false);
      });
    }
  }, [isOpen, pdfData, pageText]);

  if (!isOpen) return null;

  const categories = ["Document", "Structure", "Content"];
  const grouped = {};
  for (const cat of categories) {
    grouped[cat] = checks.filter((c) => c.category === cat);
  }

  const passCount = checks.filter((c) => c.status === STATUS.PASS).length;
  const failCount = checks.filter((c) => c.status === STATUS.FAIL).length;
  const warnCount = checks.filter((c) => c.status === STATUS.WARN).length;
  const total = checks.length;
  const score = total > 0 ? Math.round(((passCount + warnCount * 0.5) / total) * 100) : 0;

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog-card w-[520px] max-h-[85vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold theme-text">
            <Accessibility className="h-4 w-4" style={{ color: "var(--accent)" }} />
            Accessibility Checker
          </h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <Loader2 className="h-6 w-6 animate-spin" style={{ color: "var(--accent)" }} />
            <p className="text-xs theme-text-muted">Checking accessibility...</p>
          </div>
        ) : (
          <div className="overflow-y-auto flex-1 -mr-2 pr-2">
            {/* Summary bar */}
            {total > 0 && (
              <div className="mb-4 rounded-lg p-3 flex items-center justify-between" style={{ background: "var(--bg-surface-2)" }}>
                <div className="flex items-center gap-3">
                  <div className="flex flex-col items-center px-3">
                    <span className="text-2xl font-bold theme-text">{score}%</span>
                    <span className="text-[10px] theme-text-muted">Score</span>
                  </div>
                  <div className="h-10 w-px" style={{ background: "var(--border)" }} />
                  <div className="flex gap-4 text-[11px]">
                    <span className="flex items-center gap-1 text-green-500">
                      <CheckCircle2 className="h-3 w-3" /> {passCount}
                    </span>
                    <span className="flex items-center gap-1 text-red-500">
                      <XCircle className="h-3 w-3" /> {failCount}
                    </span>
                    <span className="flex items-center gap-1 text-yellow-500">
                      <AlertTriangle className="h-3 w-3" /> {warnCount}
                    </span>
                  </div>
                </div>
                <div className="h-2 w-24 rounded-full overflow-hidden" style={{ background: "var(--bg-hover)" }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${score}%`,
                      background: score >= 75 ? "#22c55e" : score >= 50 ? "#eab308" : "#ef4444",
                    }}
                  />
                </div>
              </div>
            )}

            {/* Grouped checks */}
            {categories.map((cat) => {
              const items = grouped[cat] || [];
              if (items.length === 0) return null;
              const catPass = items.filter((c) => c.status === STATUS.PASS).length;
              const catTotal = items.length;
              const isExpanded = expandedCategory === cat || expandedCategory === null;

              return (
                <div key={cat} className="mb-3">
                  <button
                    onClick={() => setExpandedCategory(expandedCategory === cat ? null : cat)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg theme-hover"
                  >
                    <span className="text-xs font-semibold theme-text">{cat}</span>
                    <span className="text-[10px] theme-text-muted">{catPass}/{catTotal} passed</span>
                  </button>
                  {isExpanded && (
                    <div className="mt-1 space-y-1 pl-1">
                      {items.map((check) => (
                        <div key={check.id} className="rounded-lg border px-3 py-2" style={{ borderColor: "var(--border)" }}>
                          <div className="flex items-start gap-2">
                            <StatusIcon status={check.status} />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium theme-text">{check.label}</p>
                              <p className="text-[11px] theme-text-muted mt-0.5">{check.detail}</p>
                              {check.recommendation && (
                                <div className="mt-1.5 rounded p-2 text-[11px]" style={{ background: "var(--bg-hover)" }}>
                                  <span className="font-medium" style={{ color: "var(--accent)" }}>Fix: </span>
                                  <span className="theme-text-2">{check.recommendation}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {/* No data */}
            {!pdfData && !loading && (
              <div className="text-center py-8">
                <p className="text-xs theme-text-muted">No PDF loaded. Open a PDF file to check accessibility.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
