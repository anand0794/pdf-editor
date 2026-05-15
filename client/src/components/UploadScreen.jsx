import { useCallback, useState, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import {
  FileUp, FileText, Sun, Moon, Clock, Type, Pencil, Scissors, Merge,
  Search, Stamp, PenTool, Layers, Highlighter, ScanText, Trash2, FolderOpen, FilePlus2,
  Sparkles, Shield, Zap, Globe,
} from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import { getAllCached, clearCache, getCachedFile } from "../utils/fileCache";
import { PDFDocument } from "pdf-lib";

const features = [
  { icon: Type, label: "Edit Text", color: "#3b82f6" },
  { icon: Pencil, label: "Annotate", color: "#8b5cf6" },
  { icon: Scissors, label: "Split & Merge", color: "#ef4444" },
  { icon: Search, label: "Search & Replace", color: "#f59e0b" },
  { icon: Stamp, label: "Stamps & Signs", color: "#ec4899" },
  { icon: Shield, label: "Redact PII", color: "#10b981" },
  { icon: ScanText, label: "OCR", color: "#06b6d4" },
  { icon: Layers, label: "Batch Process", color: "#f97316" },
  { icon: Zap, label: "AI Assistant", color: "#a855f7" },
  { icon: Globe, label: "Collaborate", color: "#14b8a6" },
];

const stats = [
  { value: "50+", label: "Tools" },
  { value: "100%", label: "Free" },
  { value: "0", label: "Uploads to server" },
  { value: "∞", label: "Files" },
];

function formatFileSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

export default function UploadScreen({ onFileUpload }) {
  const { theme, toggle } = useTheme();
  const [cachedFiles, setCachedFiles] = useState([]);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(null);

  useEffect(() => { requestAnimationFrame(() => setMounted(true)); }, []);
  useEffect(() => {
    getAllCached().then((files) => {
      setCachedFiles(files.sort((a, b) => new Date(b.date) - new Date(a.date)));
    });
  }, []);

  const handleClearHistory = useCallback(async () => {
    await clearCache();
    setCachedFiles([]);
    localStorage.removeItem("pdf-editor-recent");
  }, []);

  const handleOpenCached = useCallback(async (name) => {
    setLoading(name);
    try {
      const data = await getCachedFile(name);
      if (data) onFileUpload(new File([data], name, { type: "application/pdf" }));
    } finally { setLoading(null); }
  }, [onFileUpload]);

  const handleCreateNew = useCallback(async () => {
    const pdfDoc = await PDFDocument.create();
    pdfDoc.addPage([595.28, 841.89]);
    const bytes = await pdfDoc.save();
    onFileUpload(new File([bytes], "Untitled.pdf", { type: "application/pdf" }));
  }, [onFileUpload]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: useCallback((accepted) => { accepted.forEach((f) => onFileUpload(f)); }, [onFileUpload]),
    accept: { "application/pdf": [".pdf"] },
    multiple: true,
  });

  return (
    <div className="flex min-h-screen flex-col items-center overflow-y-auto relative landing-bg">
      {/* Animated background */}
      <div className="landing-gradient" style={{ position: "fixed" }} />
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="landing-blob blob-1" />
        <div className="landing-blob blob-2" />
        <div className="landing-blob blob-3" />
        <div className="landing-blob blob-4" />
        <div className="landing-blob blob-5" />
        {/* Floating particles */}
        {Array.from({ length: 20 }, (_, i) => (
          <div key={i} className="landing-particle" style={{
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            animationDelay: `${Math.random() * 8}s`,
            animationDuration: `${6 + Math.random() * 8}s`,
          }} />
        ))}
      </div>

      {/* Top right: credit + theme */}
      <div className="fixed top-4 right-4 z-10 flex items-center gap-2">
        <a
          href="https://in.linkedin.com/in/anand0794"
          target="_blank"
          rel="noopener noreferrer"
          className="landing-glass rounded-full px-3 py-1.5 text-[10px] font-medium theme-text-muted hover:theme-text transition-all hover:scale-105"
        >
          Vibe coded by <span className="font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">Anand</span>
        </a>
        <button onClick={toggle} className="landing-glass rounded-full p-2.5 transition-transform hover:scale-110" title="Toggle theme">
          {theme === "dark" ? <Sun className="h-5 w-5 text-yellow-400" /> : <Moon className="h-5 w-5 text-blue-600" />}
        </button>
      </div>

      {/* Main content */}
      <div className="relative z-[1] flex flex-col items-center pt-10 sm:pt-16 pb-12 px-4 sm:px-6 w-full max-w-2xl">

        {/* Hero */}
        <div className={`text-center transition-all duration-1000 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
          <div className="inline-flex items-center gap-2 mb-4 rounded-full px-4 py-1.5 landing-glass">
            <Sparkles className="h-3.5 w-3.5 text-yellow-400" />
            <span className="text-xs font-semibold bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              Free & Open Source — No Upload Required
            </span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight landing-title-gradient">
            PDF Editor
          </h1>
          <p className="mt-3 text-sm sm:text-base theme-text-muted max-w-lg mx-auto leading-relaxed">
            The most powerful browser-based PDF editor. Edit, annotate, merge, sign, redact — everything runs locally in your browser.
          </p>
        </div>

        {/* Stats row */}
        <div className={`flex flex-wrap justify-center gap-4 sm:gap-6 mt-6 mb-8 transition-all duration-1000 delay-200 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
          {stats.map(({ value, label }) => (
            <div key={label} className="text-center">
              <div className="text-xl sm:text-2xl font-black landing-title-gradient">{value}</div>
              <div className="text-[9px] sm:text-[10px] uppercase tracking-wider theme-text-muted font-semibold">{label}</div>
            </div>
          ))}
        </div>

        {/* Feature pills */}
        <div className={`flex flex-wrap justify-center gap-1.5 sm:gap-2 mb-6 sm:mb-8 max-w-xl transition-all duration-1000 delay-300 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
          {features.map(({ icon: Icon, label, color }, i) => (
            <div key={label}
              className="flex items-center gap-1 sm:gap-1.5 rounded-full px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-[10px] sm:text-[11px] font-semibold landing-pill landing-feature-pill"
              style={{ "--pill-color": color, animationDelay: `${i * 80}ms` }}>
              <Icon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />{label}
            </div>
          ))}
        </div>

        {/* Action area: drop zone + create new */}
        <div className={`w-full flex flex-col sm:flex-row gap-4 transition-all duration-1000 delay-500 ${mounted ? "opacity-100 scale-100" : "opacity-0 scale-95"}`}>
          {/* Drop zone */}
          <div
            {...getRootProps()}
            className={`flex-1 flex cursor-pointer flex-col items-center gap-4 rounded-2xl p-6 sm:p-8 transition-all duration-300 landing-dropzone ${isDragActive ? "landing-dropzone-active" : ""}`}
          >
            <input {...getInputProps()} />
            <div className={`flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl transition-all duration-300 ${isDragActive ? "scale-125 rotate-12" : "landing-icon-float"}`}
              style={{ background: "linear-gradient(135deg, rgba(59,130,246,0.2), rgba(139,92,246,0.2))" }}>
              {isDragActive
                ? <FileText className="h-7 w-7 sm:h-8 sm:w-8 animate-bounce text-blue-400" />
                : <FileUp className="h-7 w-7 sm:h-8 sm:w-8 text-blue-400" />}
            </div>
            <div className="text-center">
              <p className="text-base sm:text-lg font-bold theme-text">{isDragActive ? "Drop it!" : "Open PDF"}</p>
              <p className="mt-1 text-xs theme-text-muted">Drag & drop or click to browse</p>
            </div>
          </div>

          {/* Create new */}
          <button
            onClick={handleCreateNew}
            className="flex w-full sm:w-40 flex-row sm:flex-col items-center justify-center gap-3 rounded-2xl p-4 sm:p-6 transition-all duration-300 landing-glass landing-create-btn"
          >
            <div className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl shrink-0"
              style={{ background: "linear-gradient(135deg, rgba(16,185,129,0.2), rgba(6,182,212,0.2))" }}>
              <FilePlus2 className="h-6 w-6 sm:h-7 sm:w-7 text-emerald-400" />
            </div>
            <div className="text-center sm:text-center text-left">
              <p className="text-sm font-bold theme-text">Create New</p>
              <p className="text-[10px] theme-text-muted">Blank A4 page</p>
            </div>
          </button>
        </div>

        {/* Keyboard hint - hidden on very small screens */}
        <p className={`mt-5 text-[10px] sm:text-[11px] theme-text-muted transition-all duration-1000 delay-700 hidden sm:block ${mounted ? "opacity-100" : "opacity-0"}`}>
          <kbd className="landing-kbd">?</kbd> shortcuts
          <span className="mx-2 opacity-30">·</span>
          <kbd className="landing-kbd">Ctrl+O</kbd> open
          <span className="mx-2 opacity-30">·</span>
          Everything runs <span className="font-semibold text-emerald-400">100% locally</span>
        </p>
        <p className={`mt-5 text-[10px] theme-text-muted transition-all duration-1000 delay-700 sm:hidden ${mounted ? "opacity-100" : "opacity-0"}`}>
          Everything runs <span className="font-semibold text-emerald-400">100% locally</span>
        </p>

        {/* Recent files */}
        {cachedFiles.length > 0 && (
          <div className={`mt-8 w-full transition-all duration-1000 delay-800 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest theme-text-muted">
                <Clock className="h-3 w-3" /> Recent Files
              </h3>
              <button onClick={handleClearHistory}
                className="flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg transition-all landing-glass theme-text-muted hover:text-red-400"
              >
                <Trash2 className="h-2.5 w-2.5" /> Clear
              </button>
            </div>
            <div className="grid gap-2">
              {cachedFiles.map((f) => (
                <button
                  key={f.name}
                  onClick={() => handleOpenCached(f.name)}
                  disabled={loading === f.name}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-left w-full landing-glass landing-file-card"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{ background: "linear-gradient(135deg, rgba(59,130,246,0.15), rgba(139,92,246,0.15))" }}>
                    <FileText className="h-5 w-5 text-blue-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold truncate theme-text">{f.name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] theme-text-muted">{formatFileSize(f.size)}</span>
                      <span className="text-[10px] theme-text-muted">{new Date(f.date).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <FolderOpen className="h-4 w-4 shrink-0 text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
