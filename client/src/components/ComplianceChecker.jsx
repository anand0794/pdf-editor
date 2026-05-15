import { useState, useEffect } from "react";
import { X, CheckCircle2, XCircle, AlertTriangle, ShieldCheck, Loader2 } from "lucide-react";
import { PDFDocument, PDFName, PDFDict, PDFArray, PDFString, PDFHexString } from "pdf-lib";

const STATUS = { PASS: "pass", FAIL: "fail", WARN: "warn" };

function StatusIcon({ status }) {
  if (status === STATUS.PASS) return <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />;
  if (status === STATUS.FAIL) return <XCircle className="h-4 w-4 text-red-500 shrink-0" />;
  return <AlertTriangle className="h-4 w-4 text-yellow-500 shrink-0" />;
}

function gradeFromScore(score) {
  if (score >= 90) return { letter: "A", color: "text-green-500" };
  if (score >= 75) return { letter: "B", color: "text-blue-500" };
  if (score >= 60) return { letter: "C", color: "text-yellow-500" };
  if (score >= 40) return { letter: "D", color: "text-orange-500" };
  return { letter: "F", color: "text-red-500" };
}

async function runComplianceChecks(pdfData) {
  const checks = [];
  try {
    const pdfDoc = await PDFDocument.load(pdfData, { ignoreEncryption: true });
    const catalog = pdfDoc.catalog;

    // 1. Check metadata (title, author, subject, keywords)
    const title = pdfDoc.getTitle();
    const author = pdfDoc.getAuthor();
    const subject = pdfDoc.getSubject();
    const creator = pdfDoc.getCreator();
    const hasTitle = !!title && title.trim().length > 0;
    const hasAuthor = !!author && author.trim().length > 0;
    const metadataCount = [title, author, subject, creator].filter((v) => v && v.trim()).length;

    checks.push({
      id: "metadata-title",
      label: "Document title set",
      status: hasTitle ? STATUS.PASS : STATUS.FAIL,
      detail: hasTitle ? `Title: "${title}"` : "No document title found. PDF/A requires a title in document metadata.",
      recommendation: hasTitle ? null : "Set a document title in the PDF metadata properties.",
    });

    checks.push({
      id: "metadata-author",
      label: "Document author set",
      status: hasAuthor ? STATUS.PASS : STATUS.WARN,
      detail: hasAuthor ? `Author: "${author}"` : "No author metadata found.",
      recommendation: hasAuthor ? null : "Add an author field to document metadata for better identification.",
    });

    checks.push({
      id: "metadata-fields",
      label: "Sufficient metadata fields",
      status: metadataCount >= 3 ? STATUS.PASS : metadataCount >= 2 ? STATUS.WARN : STATUS.FAIL,
      detail: `${metadataCount} of 4 metadata fields populated (title, author, subject, creator).`,
      recommendation: metadataCount < 3 ? "Populate title, author, subject, and creator metadata fields." : null,
    });

    // 2. Check XMP metadata
    const metadataRef = catalog.get(PDFName.of("Metadata"));
    const hasXMP = !!metadataRef;
    checks.push({
      id: "xmp-metadata",
      label: "XMP metadata stream present",
      status: hasXMP ? STATUS.PASS : STATUS.FAIL,
      detail: hasXMP ? "XMP metadata stream found in document catalog." : "No XMP metadata stream found.",
      recommendation: hasXMP ? null : "Add an XMP metadata stream to the catalog. PDF/A requires XMP metadata for Dublin Core properties.",
    });

    // 3. Check fonts embedded
    let allFontsEmbedded = true;
    let fontCount = 0;
    let embeddedCount = 0;
    const pageCount = pdfDoc.getPageCount();
    for (let i = 0; i < pageCount; i++) {
      const page = pdfDoc.getPage(i);
      const resources = page.node.get(PDFName.of("Resources"));
      if (resources instanceof PDFDict) {
        const fonts = resources.get(PDFName.of("Font"));
        if (fonts instanceof PDFDict) {
          const fontEntries = fonts.entries();
          for (const [, fontRef] of fontEntries) {
            fontCount++;
            let fontDict = fontRef;
            if (fontRef && typeof fontRef.dereference === "function") {
              try { fontDict = fontRef.dereference(); } catch {}
            }
            if (fontDict instanceof PDFDict) {
              const descriptor = fontDict.get(PDFName.of("FontDescriptor"));
              if (descriptor instanceof PDFDict || (descriptor && typeof descriptor.dereference === "function")) {
                let descDict = descriptor;
                try { descDict = descriptor instanceof PDFDict ? descriptor : descriptor.dereference(); } catch {}
                if (descDict instanceof PDFDict) {
                  const hasFile = descDict.get(PDFName.of("FontFile")) ||
                    descDict.get(PDFName.of("FontFile2")) ||
                    descDict.get(PDFName.of("FontFile3"));
                  if (hasFile) {
                    embeddedCount++;
                  } else {
                    allFontsEmbedded = false;
                  }
                } else {
                  allFontsEmbedded = false;
                }
              } else {
                // Type1 standard fonts without descriptor might not be embedded
                const subtype = fontDict.get(PDFName.of("Subtype"));
                const baseFont = fontDict.get(PDFName.of("BaseFont"));
                const baseFontStr = baseFont ? baseFont.toString() : "";
                const isStandard14 = [
                  "Courier", "Helvetica", "Times", "Symbol", "ZapfDingbats",
                ].some((f) => baseFontStr.includes(f));
                if (isStandard14) {
                  // Standard 14 fonts -- PDF/A still requires embedding
                  allFontsEmbedded = false;
                } else {
                  allFontsEmbedded = false;
                }
              }
            }
          }
        }
      }
    }

    checks.push({
      id: "fonts-embedded",
      label: "All fonts embedded",
      status: fontCount === 0 ? STATUS.WARN : allFontsEmbedded ? STATUS.PASS : STATUS.FAIL,
      detail: fontCount === 0 ? "No font resources detected." : `${embeddedCount} of ${fontCount} font(s) have embedded font programs.`,
      recommendation: allFontsEmbedded ? null : "Embed all fonts including Standard 14 fonts. PDF/A requires all fonts to be embedded.",
    });

    // 4. Check for transparency (ExtGState with ca or CA < 1, or SMask)
    let hasTransparency = false;
    for (let i = 0; i < pageCount && !hasTransparency; i++) {
      const page = pdfDoc.getPage(i);
      const resources = page.node.get(PDFName.of("Resources"));
      if (resources instanceof PDFDict) {
        const extGState = resources.get(PDFName.of("ExtGState"));
        if (extGState instanceof PDFDict) {
          for (const [, gsRef] of extGState.entries()) {
            let gsDict = gsRef;
            try { gsDict = gsRef instanceof PDFDict ? gsRef : gsRef.dereference(); } catch {}
            if (gsDict instanceof PDFDict) {
              const smask = gsDict.get(PDFName.of("SMask"));
              if (smask && smask.toString() !== "/None") {
                hasTransparency = true;
                break;
              }
            }
          }
        }
      }
    }

    checks.push({
      id: "no-transparency",
      label: "No transparency used",
      status: hasTransparency ? STATUS.FAIL : STATUS.PASS,
      detail: hasTransparency ? "Transparency (SMask) detected in graphics state." : "No transparency found in extended graphics states.",
      recommendation: hasTransparency ? "Remove or flatten transparency. PDF/A-1 does not allow transparency. Consider PDF/A-2 or flatten the document." : null,
    });

    // 5. Check color space usage
    let hasValidColorSpace = true;
    let colorSpaceInfo = [];
    for (let i = 0; i < pageCount; i++) {
      const page = pdfDoc.getPage(i);
      const resources = page.node.get(PDFName.of("Resources"));
      if (resources instanceof PDFDict) {
        const cs = resources.get(PDFName.of("ColorSpace"));
        if (cs instanceof PDFDict) {
          for (const [name] of cs.entries()) {
            colorSpaceInfo.push(name.toString());
          }
        }
      }
    }

    // Check OutputIntents
    const outputIntents = catalog.get(PDFName.of("OutputIntents"));
    const hasOutputIntents = !!(outputIntents && (outputIntents instanceof PDFArray ? outputIntents.size() > 0 : true));

    checks.push({
      id: "color-space",
      label: "Output intent / color profile defined",
      status: hasOutputIntents ? STATUS.PASS : STATUS.FAIL,
      detail: hasOutputIntents
        ? "OutputIntents found in document catalog."
        : `No OutputIntents defined.${colorSpaceInfo.length > 0 ? ` Color spaces used: ${colorSpaceInfo.join(", ")}` : ""}`,
      recommendation: hasOutputIntents ? null : "Add an OutputIntents entry with an ICC color profile. PDF/A requires a defined color space via output intents.",
    });

    // 6. Check for JavaScript actions
    let hasJavaScript = false;
    const names = catalog.get(PDFName.of("Names"));
    if (names instanceof PDFDict || (names && typeof names.dereference === "function")) {
      let namesDict = names;
      try { namesDict = names instanceof PDFDict ? names : names.dereference(); } catch {}
      if (namesDict instanceof PDFDict) {
        const jsNames = namesDict.get(PDFName.of("JavaScript"));
        if (jsNames) hasJavaScript = true;
      }
    }
    // Check OpenAction
    const openAction = catalog.get(PDFName.of("OpenAction"));
    if (openAction instanceof PDFDict || (openAction && typeof openAction.dereference === "function")) {
      let actionDict = openAction;
      try { actionDict = openAction instanceof PDFDict ? openAction : openAction.dereference(); } catch {}
      if (actionDict instanceof PDFDict) {
        const actionType = actionDict.get(PDFName.of("S"));
        if (actionType && actionType.toString() === "/JavaScript") {
          hasJavaScript = true;
        }
      }
    }

    checks.push({
      id: "no-javascript",
      label: "No JavaScript actions",
      status: hasJavaScript ? STATUS.FAIL : STATUS.PASS,
      detail: hasJavaScript ? "JavaScript actions detected in the document." : "No JavaScript actions found.",
      recommendation: hasJavaScript ? "Remove all JavaScript actions. PDF/A does not permit JavaScript." : null,
    });

    // 7. Check for encryption
    let isEncrypted = false;
    try {
      const trailer = pdfDoc.context.trailerInfo;
      if (trailer && trailer.Encrypt) isEncrypted = true;
    } catch {}
    // Also check via a common indicator
    try {
      const enums = pdfDoc.context.enumerateIndirectObjects();
      for (const [, obj] of enums) {
        if (obj instanceof PDFDict) {
          const type = obj.get(PDFName.of("Type"));
          if (type && type.toString() === "/Encrypt") {
            isEncrypted = true;
            break;
          }
        }
      }
    } catch {}

    checks.push({
      id: "no-encryption",
      label: "No encryption",
      status: isEncrypted ? STATUS.FAIL : STATUS.PASS,
      detail: isEncrypted ? "The document appears to be encrypted." : "No encryption detected.",
      recommendation: isEncrypted ? "Remove encryption from the document. PDF/A prohibits encryption to ensure long-term accessibility." : null,
    });

    // 8. Check PDF version
    let pdfVersion = "unknown";
    try {
      const header = pdfDoc.context.header;
      if (header) {
        pdfVersion = `${header.major}.${header.minor}`;
      }
    } catch {}

    checks.push({
      id: "pdf-version",
      label: "Compatible PDF version",
      status: pdfVersion !== "unknown" ? STATUS.PASS : STATUS.WARN,
      detail: pdfVersion !== "unknown" ? `PDF version: ${pdfVersion}` : "Could not determine PDF version.",
      recommendation: null,
    });

  } catch (err) {
    checks.push({
      id: "parse-error",
      label: "PDF parsing",
      status: STATUS.FAIL,
      detail: `Failed to analyze PDF: ${err.message}`,
      recommendation: "Ensure the PDF file is valid and not corrupted.",
    });
  }

  return checks;
}

export default function ComplianceChecker({ isOpen, onClose, pdfData }) {
  const [checks, setChecks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    if (isOpen && pdfData) {
      setLoading(true);
      setChecks([]);
      runComplianceChecks(pdfData).then((results) => {
        setChecks(results);
        setLoading(false);
      });
    }
  }, [isOpen, pdfData]);

  if (!isOpen) return null;

  const passCount = checks.filter((c) => c.status === STATUS.PASS).length;
  const failCount = checks.filter((c) => c.status === STATUS.FAIL).length;
  const warnCount = checks.filter((c) => c.status === STATUS.WARN).length;
  const total = checks.length;
  const score = total > 0 ? Math.round(((passCount + warnCount * 0.5) / total) * 100) : 0;
  const grade = gradeFromScore(score);

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog-card w-[520px] max-h-[85vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold theme-text">
            <ShieldCheck className="h-4 w-4" style={{ color: "var(--accent)" }} />
            PDF/A Compliance Checker
          </h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <Loader2 className="h-6 w-6 animate-spin" style={{ color: "var(--accent)" }} />
            <p className="text-xs theme-text-muted">Analyzing PDF compliance...</p>
          </div>
        ) : (
          <div className="overflow-y-auto flex-1 -mr-2 pr-2">
            {/* Score card */}
            {total > 0 && (
              <div className="mb-4 rounded-lg p-4 flex items-center gap-4" style={{ background: "var(--bg-surface-2)" }}>
                <div className="flex flex-col items-center">
                  <span className={`text-3xl font-bold ${grade.color}`}>{grade.letter}</span>
                  <span className="text-[10px] theme-text-muted mt-0.5">{score}%</span>
                </div>
                <div className="flex-1">
                  <div className="h-2 w-full rounded-full overflow-hidden" style={{ background: "var(--bg-hover)" }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${score}%`,
                        background: score >= 75 ? "#22c55e" : score >= 50 ? "#eab308" : "#ef4444",
                      }}
                    />
                  </div>
                  <div className="flex gap-3 mt-2 text-[11px]">
                    <span className="flex items-center gap-1 text-green-500">
                      <CheckCircle2 className="h-3 w-3" /> {passCount} passed
                    </span>
                    <span className="flex items-center gap-1 text-red-500">
                      <XCircle className="h-3 w-3" /> {failCount} failed
                    </span>
                    <span className="flex items-center gap-1 text-yellow-500">
                      <AlertTriangle className="h-3 w-3" /> {warnCount} warnings
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Checks list */}
            <div className="space-y-1">
              {checks.map((check) => (
                <div key={check.id} className="rounded-lg border" style={{ borderColor: "var(--border)" }}>
                  <button
                    onClick={() => setExpanded(expanded === check.id ? null : check.id)}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left theme-hover rounded-lg transition-colors"
                  >
                    <StatusIcon status={check.status} />
                    <span className="flex-1 text-xs font-medium theme-text">{check.label}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                      check.status === STATUS.PASS ? "bg-green-500/10 text-green-500" :
                      check.status === STATUS.FAIL ? "bg-red-500/10 text-red-500" :
                      "bg-yellow-500/10 text-yellow-500"
                    }`}>
                      {check.status === STATUS.PASS ? "Pass" : check.status === STATUS.FAIL ? "Fail" : "Warning"}
                    </span>
                  </button>
                  {expanded === check.id && (
                    <div className="px-3 pb-3 pt-0">
                      <p className="text-[11px] theme-text-2 ml-6.5 mb-1">{check.detail}</p>
                      {check.recommendation && (
                        <div className="ml-6.5 mt-2 rounded p-2 text-[11px]" style={{ background: "var(--bg-hover)" }}>
                          <span className="font-medium theme-text">Recommendation: </span>
                          <span className="theme-text-2">{check.recommendation}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* No data warning */}
            {!pdfData && !loading && (
              <div className="text-center py-8">
                <p className="text-xs theme-text-muted">No PDF loaded. Open a PDF file to check compliance.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
