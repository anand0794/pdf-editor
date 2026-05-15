import { useState, useCallback } from "react";
import { Bot, Loader2, Shield, FileText, Wand2, Send, X, CheckCircle, AlertTriangle } from "lucide-react";
import { deleteTextInContent } from "../utils/pdfContentEditor";

function Markdown({ text }) {
  if (!text) return null;
  const lines = text.split("\n");
  return (
    <div className="space-y-1">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        let html = line
          .replace(/\*\*(.+?)\*\*/g, '<strong class="text-white">$1</strong>')
          .replace(/\*(.+?)\*/g, '<em>$1</em>')
          .replace(/`(.+?)`/g, '<code class="rounded bg-white/10 px-1 py-0.5 text-purple-300">$1</code>');
        if (line.startsWith("- ")) {
          html = html.slice(2);
          return <div key={i} className="flex gap-1.5"><span className="mt-0.5 text-purple-400">·</span><span dangerouslySetInnerHTML={{ __html: html }} /></div>;
        }
        return <div key={i} dangerouslySetInnerHTML={{ __html: html }} />;
      })}
    </div>
  );
}

export default function AiPanel({ isOpen, onClose, pageText, pdfData, pageIndex, onPdfDataChange }) {
  const [mode, setMode] = useState("summarize");
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [piiResults, setPiiResults] = useState([]);

  const PII_PATTERNS = [
    { type: "Email", regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g },
    { type: "Phone", regex: /(?:\+\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g },
    { type: "SSN", regex: /\b\d{3}-\d{2}-\d{4}\b/g },
    { type: "Credit Card", regex: /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g },
    { type: "IP Address", regex: /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g },
    { type: "Date of Birth", regex: /\b(?:0[1-9]|1[0-2])\/(?:0[1-9]|[12]\d|3[01])\/(?:19|20)\d{2}\b/g },
  ];

  const runSummarize = () => {
    if (!pageText) { setResult("No text found on this page. Try running OCR first."); return; }
    setLoading(true);
    setTimeout(() => {
      const sentences = pageText.split(/[.!?]+/).filter((s) => s.trim().length > 10);
      const wordCount = pageText.split(/\s+/).length;
      const topSentences = sentences.slice(0, Math.min(5, sentences.length));
      const keywords = extractKeywords(pageText);
      setResult(
        `**Page Summary** (${wordCount} words, ${sentences.length} sentences)\n\n` +
        topSentences.map((s) => "- " + s.trim()).join("\n") +
        (keywords.length ? `\n\n*Key topics:* ${keywords.join(", ")}` : "")
      );
      setLoading(false);
    }, 500);
  };

  const runSmartRedact = () => {
    if (!pageText) { setPiiResults([]); setResult("No text to scan."); return; }
    setLoading(true);
    setTimeout(() => {
      const found = [];
      PII_PATTERNS.forEach(({ type, regex }) => {
        const matches = pageText.match(regex) || [];
        matches.forEach((m) => found.push({ type, value: m }));
      });
      setPiiResults(found);
      setResult(found.length
        ? `Found **${found.length}** PII item(s). Click *Redact All* to black them out in the PDF.`
        : "No PII detected on this page.");
      setLoading(false);
    }, 300);
  };

  const handleRedactAll = useCallback(async () => {
    if (!piiResults.length || !pdfData || !onPdfDataChange) return;
    setLoading(true);
    try {
      let data = pdfData;
      for (const pii of piiResults) {
        const newBytes = await deleteTextInContent(data, pageIndex, pii.value);
        data = new Uint8Array(newBytes);
      }
      onPdfDataChange(data);
      setResult(`**Redacted ${piiResults.length} PII item(s)** from the PDF.`);
      setPiiResults([]);
    } catch (err) {
      console.error("Redact failed:", err);
      setResult("Redaction failed: " + err.message);
    } finally {
      setLoading(false);
    }
  }, [piiResults, pdfData, pageIndex, onPdfDataChange]);

  const runNlEdit = () => {
    if (!prompt.trim()) return;
    setLoading(true);
    setTimeout(() => {
      const lower = prompt.toLowerCase();
      const suggestions = [];

      if (lower.includes("summarize") || lower.includes("summary")) {
        suggestions.push("Switch to the **Summarize** tab to get an AI summary of the page content.");
      }
      if (lower.includes("redact") || lower.includes("pii") || lower.includes("sensitive")) {
        suggestions.push("Switch to the **Smart Redact** tab to scan and redact PII automatically.");
      }
      if (lower.includes("bigger") || lower.includes("larger") || lower.includes("size")) {
        suggestions.push("Select the text object with `V`, then change the **Size** dropdown in the toolbar.");
      }
      if (lower.includes("move") || lower.includes("position") || lower.includes("drag")) {
        suggestions.push("Use the **Select** tool (`V`) to click and drag any object to reposition it.");
      }
      if (lower.includes("color") || lower.includes("red") || lower.includes("blue") || lower.includes("green")) {
        suggestions.push("Select the object, then use the **Stroke/Fill** color pickers in the toolbar.");
      }
      if (lower.includes("delete") || lower.includes("remove") || lower.includes("erase")) {
        suggestions.push("Select the object and press `Delete`, or use the **Eraser** tool (`E`).\nFor PDF text, use the **Edit Text** tool (`S`) and click the text block to delete it.");
      }
      if (lower.includes("add") || lower.includes("insert") || lower.includes("create")) {
        suggestions.push("Use **Text** (`T`) for text, **Shapes** (`R`/`C`/`L`) for shapes, or **Image** (`I`) to insert an image.");
      }
      if (lower.includes("replace") || lower.includes("change text") || lower.includes("edit text")) {
        suggestions.push("Use the **Edit Text** tool (`S`) to click on text blocks, then choose **Replace in PDF**.\nOr use `Ctrl+F` to search and replace.");
      }
      if (lower.includes("sign") || lower.includes("signature")) {
        suggestions.push("Open the **Signature** dialog from the top menu bar to draw or upload a signature.");
      }
      if (lower.includes("watermark") || lower.includes("stamp")) {
        suggestions.push("Use the **Watermark** or **Stamp** options in the top menu bar.");
      }
      if (lower.includes("merge") || lower.includes("combine")) {
        suggestions.push("Use **Merge** in the top menu to combine multiple PDF files.");
      }
      if (lower.includes("split") || lower.includes("extract page")) {
        suggestions.push("Use **Split** in the top menu to extract a range of pages into a new PDF.");
      }
      if (lower.includes("rotate")) {
        suggestions.push("Right-click a page thumbnail or use the top menu to **Rotate** pages.");
      }
      if (lower.includes("measure") || lower.includes("distance") || lower.includes("ruler")) {
        suggestions.push("Use the **Measure** tool (`M`) to click two points and see the distance in pt/in/cm.");
      }

      if (suggestions.length === 0) {
        suggestions.push(
          `I'll help with that! Here are the most relevant tools for "${prompt}":\n\n` +
          "- **Select** (`V`) — move/resize objects\n" +
          "- **Edit Text** (`S`) — click text to delete/replace in PDF\n" +
          "- **Text** (`T`) — add new text annotations\n" +
          "- **Draw** (`D`) — freehand drawing\n" +
          "- **Shapes** (`R`/`C`/`L`/`A`) — rectangles, circles, lines, arrows\n" +
          "- `Ctrl+F` — search and replace text"
        );
      }

      setResult(suggestions.join("\n\n"));
      setLoading(false);
    }, 300);
  };

  const runAutoFill = () => {
    setLoading(true);
    setTimeout(() => {
      const fields = [];
      if (pageText) {
        if (/name/i.test(pageText)) fields.push({ label: "Name", suggestion: "John Doe" });
        if (/email/i.test(pageText)) fields.push({ label: "Email", suggestion: "john@example.com" });
        if (/phone|tel/i.test(pageText)) fields.push({ label: "Phone", suggestion: "(555) 123-4567" });
        if (/date/i.test(pageText)) fields.push({ label: "Date", suggestion: new Date().toLocaleDateString() });
        if (/address|street|city/i.test(pageText)) fields.push({ label: "Address", suggestion: "123 Main St" });
        if (/sign/i.test(pageText)) fields.push({ label: "Signature", suggestion: "Use the Signature tool in top bar" });
        if (/company|organization/i.test(pageText)) fields.push({ label: "Company", suggestion: "Acme Corp" });
        if (/title|position/i.test(pageText)) fields.push({ label: "Title", suggestion: "Software Engineer" });
      }
      setResult(fields.length
        ? `**Auto-fill suggestions:**\n\n${fields.map((f) => `- **${f.label}**: ${f.suggestion}`).join("\n")}\n\n*Use the Edit Text tool to replace field values in the PDF.*`
        : "No recognizable form fields found in the text.");
      setLoading(false);
    }, 300);
  };

  if (!isOpen) return null;

  const modes = [
    { id: "summarize", icon: FileText, label: "Summarize" },
    { id: "redact", icon: Shield, label: "Redact" },
    { id: "edit", icon: Wand2, label: "Ask AI" },
    { id: "autofill", icon: Bot, label: "Auto-fill" },
  ];

  return (
    <div className="flex w-72 shrink-0 flex-col border-l theme-border theme-surface">
      <div className="flex items-center justify-between border-b theme-border px-3 py-2">
        <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider theme-text-2">
          <Bot className="h-3.5 w-3.5 text-purple-400" /> AI Assistant
        </span>
        <button onClick={onClose} className="rounded p-0.5 theme-text-muted hover:theme-text hover:theme-surface-2">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex gap-1 border-b theme-border px-2 py-1.5">
        {modes.map(({ id, icon: Icon, label }) => (
          <button key={id} onClick={() => { setMode(id); setResult(""); setPiiResults([]); }}
            className={`flex items-center gap-1 rounded px-2 py-1 text-[10px] transition-colors ${mode === id ? "bg-purple-600/20 text-purple-400" : "theme-text-muted hover:theme-surface-2 hover:theme-text"}`}>
            <Icon className="h-3 w-3" />{label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {mode === "summarize" && (
          <button onClick={runSummarize} disabled={loading} className="w-full rounded-lg bg-purple-600 py-2 text-xs font-medium text-white hover:bg-purple-500 disabled:opacity-50">
            {loading ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : "Summarize Current Page"}
          </button>
        )}

        {mode === "redact" && (
          <div className="space-y-2">
            <button onClick={runSmartRedact} disabled={loading} className="w-full rounded-lg bg-red-600 py-2 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-50">
              {loading ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : "Scan for PII"}
            </button>
            {piiResults.length > 0 && (
              <>
                <div className="max-h-40 overflow-y-auto rounded-lg border theme-border p-2 space-y-1">
                  {piiResults.map((p, i) => (
                    <div key={i} className="flex items-center justify-between rounded px-1.5 py-1 hover:theme-surface-2">
                      <span className="flex items-center gap-1.5 text-[10px] theme-text-2">
                        <AlertTriangle className="h-3 w-3 text-amber-400" />
                        {p.type}
                      </span>
                      <span className="font-mono text-[10px] text-red-400">{p.value}</span>
                    </div>
                  ))}
                </div>
                <button onClick={handleRedactAll} disabled={loading}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-800 py-2 text-xs font-medium text-red-200 hover:bg-red-700 disabled:opacity-50">
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Shield className="h-3.5 w-3.5" />}
                  Redact All ({piiResults.length})
                </button>
              </>
            )}
          </div>
        )}

        {mode === "edit" && (
          <div className="flex gap-1">
            <input value={prompt} onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && runNlEdit()}
              placeholder="How do I add a signature?"
              className="flex-1 rounded-lg theme-surface-2 px-2.5 py-1.5 text-xs theme-text outline-none ring-1 ring-transparent focus:ring-purple-500/50" />
            <button onClick={runNlEdit} disabled={loading} className="rounded-lg bg-purple-600 px-2.5 text-white hover:bg-purple-500 disabled:opacity-50">
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            </button>
          </div>
        )}

        {mode === "autofill" && (
          <button onClick={runAutoFill} disabled={loading} className="w-full rounded-lg bg-purple-600 py-2 text-xs font-medium text-white hover:bg-purple-500 disabled:opacity-50">
            {loading ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : "Detect & Suggest Fields"}
          </button>
        )}

        {result && (
          <div className="rounded-lg theme-surface-2 p-3 text-xs leading-relaxed theme-text">
            <Markdown text={result} />
          </div>
        )}

        {!result && !loading && (
          <div className="rounded-lg border border-dashed theme-border p-4 text-center">
            <Bot className="mx-auto h-8 w-8 theme-text-muted opacity-30" />
            <p className="mt-2 text-[10px] theme-text-muted">
              {mode === "summarize" && "Click above to generate a summary of the current page."}
              {mode === "redact" && "Scan the page for emails, phones, SSNs, and other PII."}
              {mode === "edit" && "Ask how to do something and get step-by-step help."}
              {mode === "autofill" && "Detect form fields and get auto-fill suggestions."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function extractKeywords(text) {
  const stopWords = new Set(["the","a","an","is","are","was","were","be","been","being","have","has","had","do","does","did","will","would","could","should","may","might","shall","can","and","but","or","nor","not","so","yet","both","either","neither","each","every","all","any","few","more","most","other","some","such","no","only","own","same","than","too","very","just","because","as","until","while","of","at","by","for","with","about","against","between","through","during","before","after","above","below","to","from","up","down","in","out","on","off","over","under","again","further","then","once","here","there","when","where","why","how","what","which","who","whom","this","that","these","those","i","me","my","we","us","our","you","your","he","him","his","she","her","it","its","they","them","their"]);
  const words = text.toLowerCase().replace(/[^a-z\s]/g, "").split(/\s+/).filter((w) => w.length > 3 && !stopWords.has(w));
  const freq = {};
  words.forEach((w) => freq[w] = (freq[w] || 0) + 1);
  return Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w]) => w);
}
