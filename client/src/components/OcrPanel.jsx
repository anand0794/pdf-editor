import { useState } from "react";
import { ScanText, Loader2, Copy, Check } from "lucide-react";

export default function OcrPanel({ ocrResults, ocrProgress, onRunOcr, currentPage }) {
  const [copied, setCopied] = useState(false);
  const text = ocrResults[currentPage] || "";
  const progress = ocrProgress;

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex flex-col border-t theme-border theme-surface">
      <div className="flex items-center justify-between px-3 py-1.5">
        <span className="text-[11px] font-medium uppercase tracking-wider theme-text-muted">
          OCR — Page {currentPage}
        </span>
        <div className="flex items-center gap-2">
          {text && (
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 rounded px-2 py-0.5 text-[10px] theme-text-2 hover:theme-surface-2"
            >
              {copied ? <Check className="h-3 w-3 text-green-400" /> : <Copy className="h-3 w-3" />}
              {copied ? "Copied" : "Copy"}
            </button>
          )}
          <button
            onClick={() => onRunOcr(currentPage)}
            disabled={progress !== null}
            className="flex items-center gap-1 rounded bg-blue-600/20 px-2 py-0.5 text-[10px] text-blue-400 hover:bg-blue-600/30 disabled:opacity-50"
          >
            {progress !== null ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin" />
                {Math.round(progress * 100)}%
              </>
            ) : (
              <>
                <ScanText className="h-3 w-3" />
                Run OCR
              </>
            )}
          </button>
        </div>
      </div>
      {text && (
        <div className="max-h-40 overflow-y-auto border-t theme-border px-3 py-2">
          <pre className="whitespace-pre-wrap text-xs leading-relaxed theme-text">{text}</pre>
        </div>
      )}
    </div>
  );
}
