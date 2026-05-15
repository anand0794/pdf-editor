import { useState, useEffect, useCallback } from "react";
import { Search, X, ChevronUp, ChevronDown, Replace, Loader2 } from "lucide-react";
import { replaceTextInContent } from "../utils/pdfContentEditor";

export default function SearchPanel({ isOpen, onClose, containerRef, pdfData, pageIndex, onPdfDataChange }) {
  const [query, setQuery] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [matches, setMatches] = useState([]);
  const [currentMatch, setCurrentMatch] = useState(-1);
  const [showReplace, setShowReplace] = useState(false);
  const [replacing, setReplacing] = useState(false);

  const search = useCallback(() => {
    if (!query || !containerRef?.current) { setMatches([]); setCurrentMatch(-1); return; }
    const textLayer = containerRef.current.querySelector(".react-pdf__Page__textContent");
    if (!textLayer) return;

    textLayer.querySelectorAll(".search-highlight").forEach((el) => el.classList.remove("search-highlight", "search-active"));

    const spans = textLayer.querySelectorAll("span");
    const found = [];
    const q = query.toLowerCase();
    spans.forEach((span) => {
      if (span.textContent.toLowerCase().includes(q)) {
        found.push(span);
        span.classList.add("search-highlight");
      }
    });
    setMatches(found);
    setCurrentMatch(found.length > 0 ? 0 : -1);
    if (found.length > 0) {
      found[0].classList.add("search-active");
      found[0].scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [query, containerRef]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(search, 300);
    return () => clearTimeout(timer);
  }, [query, isOpen, search]);

  useEffect(() => {
    if (!isOpen) {
      const textLayer = containerRef?.current?.querySelector(".react-pdf__Page__textContent");
      if (textLayer) textLayer.querySelectorAll(".search-highlight").forEach((el) => el.classList.remove("search-highlight", "search-active"));
    }
  }, [isOpen]);

  const navigate = (dir) => {
    if (!matches.length) return;
    matches[currentMatch]?.classList.remove("search-active");
    const next = (currentMatch + dir + matches.length) % matches.length;
    setCurrentMatch(next);
    matches[next]?.classList.add("search-active");
    matches[next]?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleReplace = useCallback(async () => {
    if (currentMatch < 0 || !matches[currentMatch] || !pdfData || !onPdfDataChange) return;
    const span = matches[currentMatch];
    const originalText = span.textContent;
    setReplacing(true);
    try {
      const newBytes = await replaceTextInContent(pdfData, pageIndex, originalText, originalText.replace(new RegExp(query, "i"), replaceText));
      onPdfDataChange(new Uint8Array(newBytes));
      const newMatches = matches.filter((_, i) => i !== currentMatch);
      setMatches(newMatches);
      setCurrentMatch(Math.min(currentMatch, newMatches.length - 1));
    } catch (err) {
      console.error("Replace failed:", err);
    } finally {
      setReplacing(false);
    }
  }, [currentMatch, matches, pdfData, pageIndex, query, replaceText, onPdfDataChange]);

  const handleReplaceAll = useCallback(async () => {
    if (!matches.length || !pdfData || !onPdfDataChange) return;
    setReplacing(true);
    try {
      let data = pdfData;
      for (const span of matches) {
        const originalText = span.textContent;
        const newText = originalText.replace(new RegExp(query, "gi"), replaceText);
        if (newText !== originalText) {
          const newBytes = await replaceTextInContent(data, pageIndex, originalText, newText);
          data = new Uint8Array(newBytes);
        }
      }
      onPdfDataChange(data);
      setMatches([]);
      setCurrentMatch(-1);
    } catch (err) {
      console.error("Replace all failed:", err);
    } finally {
      setReplacing(false);
    }
  }, [matches, pdfData, pageIndex, query, replaceText, onPdfDataChange]);

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "f") {
        e.preventDefault();
        onClose(!isOpen);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="absolute right-4 top-2 z-50 flex flex-col gap-1.5 rounded-lg border theme-border-strong theme-surface p-2 shadow-xl">
      <div className="flex items-center gap-1">
        <Search className="h-3.5 w-3.5 theme-text-muted" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") navigate(e.shiftKey ? -1 : 1); if (e.key === "Escape") onClose(false); }}
          placeholder="Search..."
          className="w-48 bg-transparent text-xs theme-text outline-none placeholder:theme-text-muted"
        />
        <span className="text-[10px] theme-text-muted">{matches.length > 0 ? `${currentMatch + 1}/${matches.length}` : "0"}</span>
        <button onClick={() => navigate(-1)} className="rounded p-0.5 theme-text-2 hover:theme-surface-2"><ChevronUp className="h-3.5 w-3.5" /></button>
        <button onClick={() => navigate(1)} className="rounded p-0.5 theme-text-2 hover:theme-surface-2"><ChevronDown className="h-3.5 w-3.5" /></button>
        <button onClick={() => setShowReplace(!showReplace)} className="rounded p-0.5 theme-text-2 hover:theme-surface-2"><Replace className="h-3.5 w-3.5" /></button>
        <button onClick={() => onClose(false)} className="rounded p-0.5 theme-text-2 hover:theme-surface-2"><X className="h-3.5 w-3.5" /></button>
      </div>
      {showReplace && (
        <div className="flex items-center gap-1">
          <input
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Replace with..."
            className="w-48 bg-transparent text-xs theme-text outline-none placeholder:theme-text-muted"
          />
          <button onClick={handleReplace} disabled={replacing} className="rounded px-2 py-0.5 text-[10px] text-blue-400 hover:bg-blue-900/30 disabled:opacity-50">
            {replacing ? <Loader2 className="h-3 w-3 animate-spin" /> : "Replace"}
          </button>
          <button onClick={handleReplaceAll} disabled={replacing} className="rounded px-2 py-0.5 text-[10px] text-blue-400 hover:bg-blue-900/30 disabled:opacity-50">
            {replacing ? <Loader2 className="h-3 w-3 animate-spin" /> : "All"}
          </button>
        </div>
      )}
    </div>
  );
}
