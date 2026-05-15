import { useState, useCallback, useRef, useEffect, useMemo, lazy, Suspense } from "react";
import { useThemeProvider } from "./hooks/useTheme";
import Toolbar from "./components/Toolbar";
import PdfViewer from "./components/PdfViewer";
import PageThumbnails from "./components/PageThumbnails";
import UploadScreen from "./components/UploadScreen";
import TopBar from "./components/TopBar";
import TabBar from "./components/TabBar";
import VersionHistory from "./components/VersionHistory";
import CollabBar from "./components/CollabBar";
import CommentsPanel from "./components/CommentsPanel";
import BookmarksPanel from "./components/BookmarksPanel";
import AttachmentsPanel from "./components/AttachmentsPanel";
import ShortcutsModal from "./components/ShortcutsModal";
import useCollaboration from "./hooks/useCollaboration";
import { PDFDocument, PDFName, PDFArray, PDFNumber, PDFDict, PDFString } from "pdf-lib";
import { burnAnnotations, deletePage, reorderPages, rotatePage, mergePdfs, splitPdf, addWatermark, compressPdf, insertBlankPage, flattenPdf, cropPage, createFromTemplate } from "./utils/pdfOperations";
import { addHeaderFooter, addStampToPage, addPageNumbers } from "./utils/pdfAdvanced";
import { cacheFile } from "./utils/fileCache";

function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(() => typeof window !== "undefined" && window.innerWidth < breakpoint);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const handler = (e) => setIsMobile(e.matches);
    mq.addEventListener("change", handler);
    setIsMobile(mq.matches);
    return () => mq.removeEventListener("change", handler);
  }, [breakpoint]);
  return isMobile;
}

// ── Auto-save constants ──
const AUTOSAVE_INTERVAL = 60000; // 60 seconds
const AUTOSAVE_SIZE_LIMIT = 5 * 1024 * 1024; // 5MB
const AUTOSAVE_KEY_PREFIX = "pdf-editor-autosave-";

const AiPanel = lazy(() => import("./components/AiPanel"));
const WatermarkDialog = lazy(() => import("./components/WatermarkDialog"));
const SignatureDialog = lazy(() => import("./components/SignatureDialog"));
const SplitDialog = lazy(() => import("./components/SplitDialog"));
const BatchDialog = lazy(() => import("./components/BatchDialog"));
const ExportDialog = lazy(() => import("./components/ExportDialog"));
const StampLibrary = lazy(() => import("./components/StampLibrary"));
const HeaderFooterDialog = lazy(() => import("./components/HeaderFooterDialog"));
const CompareDialog = lazy(() => import("./components/CompareDialog"));
const PageNumberDialog = lazy(() => import("./components/PageNumberDialog"));
const CropDialog = lazy(() => import("./components/CropDialog"));
const PageLabelsDialog = lazy(() => import("./components/PageLabelsDialog"));
const ImageExtractor = lazy(() => import("./components/ImageExtractor"));
const TextToSpeech = lazy(() => import("./components/TextToSpeech"));
const LinkEditor = lazy(() => import("./components/LinkEditor"));
const TableDetector = lazy(() => import("./components/TableDetector"));
const FormFieldCreator = lazy(() => import("./components/FormFieldCreator"));
const FormDataExport = lazy(() => import("./components/FormDataExport"));
const ComplianceChecker = lazy(() => import("./components/ComplianceChecker"));
const AccessibilityChecker = lazy(() => import("./components/AccessibilityChecker"));
const DiffViewer = lazy(() => import("./components/DiffViewer"));
const PageTemplates = lazy(() => import("./components/PageTemplates"));
const MailMerge = lazy(() => import("./components/MailMerge"));

let nextTabId = 1;

function createTab(file, data) {
  return {
    id: nextTabId++,
    name: file.name,
    file,
    pdfData: data,
    annotations: {},
    currentPage: 1,
    totalPages: 0,
    zoom: 1,
    revision: 0,
    versions: [{ id: Date.now(), label: "Original", timestamp: new Date().toLocaleTimeString(), pages: 0, data }],
    versionIndex: 0,
    comments: [],
    modified: false,
  };
}

export default function App() {
  const isMobile = useIsMobile(768);
  const [showThumbnails, setShowThumbnails] = useState(true);
  const [tabs, setTabs] = useState([]);
  const [activeTabId, setActiveTabId] = useState(null);
  const [activeTool, setActiveTool] = useState("select");

  // Shared style state
  const [strokeColor, setStrokeColor] = useState("#1e40af");
  const [fillColor, setFillColor] = useState("transparent");
  const [fontSize, setFontSize] = useState(16);
  const [fontFamily, setFontFamily] = useState("Helvetica, Arial, sans-serif");
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [pendingImage, setPendingImage] = useState(null);
  const [pageText, setPageText] = useState("");
  const [bold, setBold] = useState(false);
  const [italic, setItalic] = useState(false);
  const [underlineFmt, setUnderlineFmt] = useState(false);
  const [textAlign, setTextAlign] = useState("left");
  const [lineHeight, setLineHeight] = useState(1.3);
  const [gridOn, setGridOn] = useState(false);
  const [saving, setSaving] = useState(false);

  // Dialogs
  const [watermarkOpen, setWatermarkOpen] = useState(false);
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [splitOpen, setSplitOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [stampOpen, setStampOpen] = useState(false);
  const [hfOpen, setHfOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [pageNumOpen, setPageNumOpen] = useState(false);
  const [cropOpen, setCropOpen] = useState(false);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [pageLabelsOpen, setPageLabelsOpen] = useState(false);
  const [imageExtOpen, setImageExtOpen] = useState(false);
  const [ttsOpen, setTtsOpen] = useState(false);
  const [linkEditorOpen, setLinkEditorOpen] = useState(false);
  const [tableDetOpen, setTableDetOpen] = useState(false);
  const [formCreatorOpen, setFormCreatorOpen] = useState(false);
  const [formExportOpen, setFormExportOpen] = useState(false);
  const [complianceOpen, setComplianceOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [diffOpen, setDiffOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [mailMergeOpen, setMailMergeOpen] = useState(false);

  // Auto-save state
  const [autosaveToast, setAutosaveToast] = useState(false);
  const [recoveryPrompt, setRecoveryPrompt] = useState(null); // { tabId, name, data }

  // Collab
  const [collabRoom] = useState(() => new URLSearchParams(window.location.search).get("room") || `room-${Date.now()}`);
  const [collabEnabled, setCollabEnabled] = useState(false);
  const collab = useCollaboration(collabRoom, collabEnabled);

  const undoRedoRef = useRef({ undo: () => {}, redo: () => {}, canUndo: () => false });
  const { theme, toggle, ThemeContext } = useThemeProvider();

  // Get current active tab
  const tab = useMemo(() => tabs.find((t) => t.id === activeTabId), [tabs, activeTabId]);

  // Helper to update active tab state
  const updateTab = useCallback((id, updater) => {
    setTabs((prev) => prev.map((t) => t.id === id ? { ...t, ...(typeof updater === "function" ? updater(t) : updater) } : t));
  }, []);

  const updateActive = useCallback((updater) => {
    if (activeTabId != null) updateTab(activeTabId, updater);
  }, [activeTabId, updateTab]);

  // Annotations are stored as refs per-tab for performance
  const annotationsMapRef = useRef({});
  const getAnnotations = useCallback(() => annotationsMapRef.current[activeTabId] || {}, [activeTabId]);
  const setAnnotations = useCallback((val) => { annotationsMapRef.current[activeTabId] = val; }, [activeTabId]);

  useEffect(() => { collab.onRemoteAnnotationRef.current = (page, data) => { const a = getAnnotations(); a[page] = data; setAnnotations(a); updateActive((t) => ({ revision: t.revision + 1 })); }; }, [collab, getAnnotations, setAnnotations, updateActive]);

  useEffect(() => {
    const extract = () => {
      const spans = document.querySelectorAll(".react-pdf__Page__textContent span");
      const text = Array.from(spans).map((s) => s.textContent).join(" ").trim();
      if (text) setPageText(text);
      return text;
    };
    const t1 = setTimeout(() => { if (!extract()) setTimeout(extract, 1000); }, 500);
    return () => clearTimeout(t1);
  }, [tab?.currentPage, tab?.revision]);

  // Recent files
  const addRecentFile = useCallback((name, size) => {
    try {
      const recent = JSON.parse(localStorage.getItem("pdf-editor-recent") || "[]");
      const filtered = recent.filter((r) => r.name !== name);
      filtered.unshift({ name, size, date: new Date().toISOString() });
      localStorage.setItem("pdf-editor-recent", JSON.stringify(filtered.slice(0, 5)));
    } catch {}
  }, []);

  // ── Auto-save: check for recovery on mount ──
  useEffect(() => {
    try {
      const keys = Object.keys(localStorage).filter((k) => k.startsWith(AUTOSAVE_KEY_PREFIX));
      if (keys.length > 0) {
        const key = keys[0];
        const saved = JSON.parse(localStorage.getItem(key));
        if (saved && saved.pdfDataBase64) {
          setRecoveryPrompt({ key, name: saved.name || "Untitled.pdf", data: saved });
        }
      }
    } catch {}
  }, []);

  // ── Auto-save: periodic save ──
  useEffect(() => {
    const uint8ToBase64 = (u8) => {
      const chunkSize = 8192;
      let result = "";
      for (let i = 0; i < u8.length; i += chunkSize) {
        result += String.fromCharCode(...u8.subarray(i, i + chunkSize));
      }
      return btoa(result);
    };
    const interval = setInterval(() => {
      const currentTabs = tabs;
      currentTabs.forEach((t) => {
        if (!t.modified || !t.pdfData) return;
        if (t.pdfData.byteLength > AUTOSAVE_SIZE_LIMIT) return;
        try {
          const u8 = t.pdfData instanceof Uint8Array ? t.pdfData : new Uint8Array(t.pdfData);
          const base64 = uint8ToBase64(u8);
          const payload = {
            name: t.name,
            tabId: t.id,
            timestamp: Date.now(),
            pdfDataBase64: base64,
            annotations: annotationsMapRef.current[t.id] || {},
          };
          localStorage.setItem(`${AUTOSAVE_KEY_PREFIX}${t.id}`, JSON.stringify(payload));
          setAutosaveToast(true);
          setTimeout(() => setAutosaveToast(false), 2000);
        } catch {}
      });
    }, AUTOSAVE_INTERVAL);
    return () => clearInterval(interval);
  }, [tabs]);

  // ── Recovery handlers ──
  const handleRecover = useCallback(() => {
    if (!recoveryPrompt?.data) return;
    try {
      const { pdfDataBase64, name, annotations } = recoveryPrompt.data;
      const binary = atob(pdfDataBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const fakeFile = { name: name || "Recovered.pdf", size: bytes.length };
      const newTab = createTab(fakeFile, bytes);
      annotationsMapRef.current[newTab.id] = annotations || {};
      setTabs((prev) => [...prev, newTab]);
      setActiveTabId(newTab.id);
      setActiveTool("select");
      localStorage.removeItem(recoveryPrompt.key);
    } catch {}
    setRecoveryPrompt(null);
  }, [recoveryPrompt]);

  const handleDismissRecovery = useCallback(() => {
    if (recoveryPrompt?.key) {
      localStorage.removeItem(recoveryPrompt.key);
    }
    setRecoveryPrompt(null);
  }, [recoveryPrompt]);

  // Clear autosave when tab is saved (modified becomes false)
  useEffect(() => {
    tabs.forEach((t) => {
      if (!t.modified) {
        try { localStorage.removeItem(`${AUTOSAVE_KEY_PREFIX}${t.id}`); } catch {}
      }
    });
  }, [tabs]);

  // Tab management
  const handleNewTab = useCallback((file) => {
    addRecentFile(file.name, file.size);
    const reader = new FileReader();
    reader.onload = (e) => {
      const data = new Uint8Array(e.target.result);
      cacheFile(file.name, data, file.size);
      const newTab = createTab(file, data);
      annotationsMapRef.current[newTab.id] = {};
      setTabs((prev) => [...prev, newTab]);
      setActiveTabId(newTab.id);
      setActiveTool("select");
    };
    reader.readAsArrayBuffer(file);
  }, [addRecentFile]);

  const handleCloseTab = useCallback((id) => {
    delete annotationsMapRef.current[id];
    setTabs((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (activeTabId === id) {
        setActiveTabId(next.length > 0 ? next[Math.max(0, prev.findIndex((t) => t.id === id) - 1)]?.id || next[0].id : null);
      }
      return next;
    });
  }, [activeTabId]);

  const handleFileUpload = useCallback((file) => handleNewTab(file), [handleNewTab]);

  // Push version for active tab
  const pushVersion = useCallback((label, data) => {
    updateActive((t) => {
      const v = { id: Date.now(), label, timestamp: new Date().toLocaleTimeString(), pages: t.totalPages, data: new Uint8Array(data) };
      const base = t.versions.slice(0, t.versionIndex + 1);
      const versions = [...base, v].slice(-30);
      return { versions, versionIndex: versions.length - 1, modified: true };
    });
  }, [updateActive]);

  // PDF operations — all operate on active tab
  const handleSave = useCallback(async () => {
    if (!tab?.pdfData) return;
    setSaving(true);
    try {
      const b = await burnAnnotations(tab.pdfData, getAnnotations());
      setAnnotations({});
      updateActive((t) => ({ pdfData: new Uint8Array(b), revision: t.revision + 1, modified: false }));
      pushVersion("Save", b);
    } finally { setSaving(false); }
  }, [tab, getAnnotations, setAnnotations, updateActive, pushVersion]);

  const handleExportPdf = useCallback(async (options = {}) => {
    if (!tab?.pdfData) return;
    setSaving(true);
    try {
      const b = await burnAnnotations(tab.pdfData, getAnnotations());
      if (options.password) {
        alert("Password protection is not yet supported in the browser. The PDF will be exported without encryption. Server-side tooling is required for password-protected PDFs.");
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([b], { type: "application/pdf" }));
      a.download = tab.name.replace(/\.pdf$/i, "-edited.pdf");
      a.click();
    } finally { setSaving(false); }
  }, [tab, getAnnotations]);

  const handleExportImage = useCallback((format, pageNum) => {
    const canvas = document.querySelector(".react-pdf__Page canvas");
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL(format === "jpg" ? "image/jpeg" : "image/png");
    a.download = `page-${pageNum || tab?.currentPage || 1}.${format}`;
    a.click();
  }, [tab]);

  const handleCompress = useCallback(async () => {
    if (!tab?.pdfData) return;
    const b = await compressPdf(tab.pdfData);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([b], { type: "application/pdf" }));
    a.download = tab.name.replace(/\.pdf$/i, "-compressed.pdf");
    a.click();
  }, [tab]);

  const setPdfData = useCallback((data) => updateActive((t) => ({ pdfData: data, revision: t.revision + 1, modified: true })), [updateActive]);

  const handleDeletePage = useCallback(async (pi) => {
    if (!tab?.pdfData || tab.totalPages <= 1) return;
    const b = await deletePage(tab.pdfData, pi);
    const nt = tab.totalPages - 1;
    const rp = pi + 1;
    const a = getAnnotations();
    const na = {};
    for (const [k, v] of Object.entries(a)) { const n = parseInt(k); if (n === rp) continue; na[n > rp ? n - 1 : n] = v; }
    setAnnotations(na);
    updateActive((t) => ({ pdfData: new Uint8Array(b), totalPages: nt, revision: t.revision + 1, currentPage: t.currentPage >= rp ? Math.max(1, Math.min(t.currentPage > rp ? t.currentPage - 1 : t.currentPage, nt)) : t.currentPage }));
    pushVersion(`Delete p${rp}`, b);
  }, [tab, getAnnotations, setAnnotations, updateActive, pushVersion]);

  const handleMovePage = useCallback(async (from, to) => {
    if (!tab?.pdfData) return;
    const o = Array.from({ length: tab.totalPages }, (_, i) => i); const [m] = o.splice(from, 1); o.splice(to, 0, m);
    const b = await reorderPages(tab.pdfData, o);
    setAnnotations({});
    updateActive((t) => ({ pdfData: new Uint8Array(b), revision: t.revision + 1, currentPage: to + 1 }));
  }, [tab, setAnnotations, updateActive]);

  const handleRotatePage = useCallback(async (pi, a) => { if (!tab?.pdfData) return; const b = await rotatePage(tab.pdfData, pi, a); updateActive((t) => ({ pdfData: new Uint8Array(b), revision: t.revision + 1 })); pushVersion(`Rotate p${pi+1}`, b); }, [tab, updateActive, pushVersion]);
  const handleMergePdfs = useCallback(async (arr) => { if (!tab?.pdfData) return; const b = await mergePdfs([tab.pdfData, ...arr]); setAnnotations({}); updateActive((t) => ({ pdfData: new Uint8Array(b), revision: t.revision + 1 })); pushVersion("Merge", b); }, [tab, setAnnotations, updateActive, pushVersion]);
  const handleSplit = useCallback(async (from, to) => { if (!tab?.pdfData) return; const b = await splitPdf(tab.pdfData, from, to); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([b], { type: "application/pdf" })); a.download = `split-p${from+1}-${to+1}.pdf`; a.click(); }, [tab]);
  const handleWatermark = useCallback(async (opts) => { if (!tab?.pdfData) return; const b = await addWatermark(tab.pdfData, opts); updateActive((t) => ({ pdfData: new Uint8Array(b), revision: t.revision + 1 })); pushVersion("Watermark", b); setWatermarkOpen(false); }, [tab, updateActive, pushVersion]);
  const handleSignature = useCallback((imgData) => { if (imgData) { setPendingImage(imgData); setSignatureOpen(false); setActiveTool("select"); } }, []);
  const handlePdfDataChange = useCallback((d) => { updateActive((t) => ({ pdfData: d, revision: t.revision + 1, modified: true })); pushVersion("Edit", d); }, [updateActive, pushVersion]);

  const pdfUndo = useCallback(() => {
    if (!tab || tab.versionIndex <= 0) return false;
    const idx = tab.versionIndex - 1;
    const v = tab.versions[idx];
    if (!v) return false;
    setAnnotations({});
    updateActive((t) => ({ pdfData: new Uint8Array(v.data), revision: t.revision + 1, versionIndex: idx }));
    return true;
  }, [tab, setAnnotations, updateActive]);

  const pdfRedo = useCallback(() => {
    if (!tab || tab.versionIndex >= tab.versions.length - 1) return false;
    const idx = tab.versionIndex + 1;
    const v = tab.versions[idx];
    if (!v) return false;
    setAnnotations({});
    updateActive((t) => ({ pdfData: new Uint8Array(v.data), revision: t.revision + 1, versionIndex: idx }));
    return true;
  }, [tab, setAnnotations, updateActive]);

  // Global shortcuts
  useEffect(() => {
    const handler = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT" || e.target.isContentEditable) return;
      if (e.key === "?" || (e.key === "/" && e.shiftKey)) { setShortcutsOpen((o) => !o); return; }
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        if (undoRedoRef.current?.canUndo?.()) { undoRedoRef.current.undo(); } else { pdfUndo(); }
        return;
      }
      if (mod && (e.key === "Z" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault();
        if (undoRedoRef.current?.canRedo?.()) { undoRedoRef.current.redo(); } else { pdfRedo(); }
        return;
      }
      if (mod && e.key === "s") { e.preventDefault(); handleSave(); return; }
      if (mod && e.key === "o") { e.preventDefault(); document.querySelector("input[accept='.pdf']")?.click(); return; }
      if (mod && e.key === "w") { e.preventDefault(); if (activeTabId) handleCloseTab(activeTabId); return; }
      if (mod && e.key === "p") { e.preventDefault(); const c = document.querySelector(".react-pdf__Page canvas"); if (c) { const w = window.open(""); w.document.write(`<img src="${c.toDataURL()}" onload="window.print();window.close()" />`); } return; }
      if (mod && e.key === "0") { e.preventDefault(); updateActive({ zoom: 1 }); return; }
      if (mod && e.key === "b") { e.preventDefault(); setBold((b) => !b); return; }
      if (mod && e.key === "i" && !e.shiftKey) { e.preventDefault(); setItalic((i) => !i); return; }
      if (mod && e.key === "u") { e.preventDefault(); setUnderlineFmt((u) => !u); return; }
    };
    document.addEventListener("keydown", handler, true);
    return () => document.removeEventListener("keydown", handler, true);
  }, [activeTabId, pdfUndo, pdfRedo, handleSave, handleCloseTab]);

  const closeAllPanels = useCallback(() => {
    setAiOpen(false); setCommentsOpen(false); setBookmarksOpen(false); setAttachmentsOpen(false); setHistoryOpen(false);
  }, []);
  const togglePanel = useCallback((setter, current) => {
    if (current) { setter(false); } else { closeAllPanels(); setter(true); }
  }, [closeAllPanels]);

  const handleRestoreVersion = useCallback((idx) => { if (!tab) return; const v = tab.versions[idx]; if (!v) return; setAnnotations({}); updateActive((t) => ({ pdfData: new Uint8Array(v.data), revision: t.revision + 1, versionIndex: idx })); }, [tab, setAnnotations, updateActive]);
  const handleAddComment = useCallback((c) => updateActive((t) => ({ comments: [...t.comments, { ...c, id: Date.now() }] })), [updateActive]);
  const handleResolve = useCallback((id) => updateActive((t) => ({ comments: t.comments.map((c) => c.id === id ? { ...c, resolved: true } : c) })), [updateActive]);
  const handleReply = useCallback((id, reply) => updateActive((t) => ({ comments: t.comments.map((c) => c.id === id ? { ...c, replies: [...(c.replies||[]), reply] } : c) })), [updateActive]);
  const handleStamp = useCallback(async (stamp) => { if (!tab?.pdfData) return; const b = await addStampToPage(tab.pdfData, tab.currentPage - 1, stamp); updateActive((t) => ({ pdfData: new Uint8Array(b), revision: t.revision + 1 })); pushVersion(`Stamp: ${stamp.label}`, b); }, [tab, updateActive, pushVersion]);
  const handleHeaderFooter = useCallback(async (opts) => { if (!tab?.pdfData) return; const b = await addHeaderFooter(tab.pdfData, opts); updateActive((t) => ({ pdfData: new Uint8Array(b), revision: t.revision + 1 })); pushVersion("Header/Footer", b); }, [tab, updateActive, pushVersion]);
  const handlePageNumbers = useCallback(async (opts) => { if (!tab?.pdfData) return; const b = await addPageNumbers(tab.pdfData, opts); updateActive((t) => ({ pdfData: new Uint8Array(b), revision: t.revision + 1 })); pushVersion("Page Numbers", b); setPageNumOpen(false); }, [tab, updateActive, pushVersion]);
  const handleInsertBlank = useCallback(async (afterIndex) => { if (!tab?.pdfData) return; const b = await insertBlankPage(tab.pdfData, afterIndex); updateActive((t) => ({ pdfData: new Uint8Array(b), totalPages: t.totalPages + 1, revision: t.revision + 1 })); pushVersion("Insert blank", b); }, [tab, updateActive, pushVersion]);
  const handleCrop = useCallback(async (opts) => { if (!tab?.pdfData) return; const b = await cropPage(tab.pdfData, tab.currentPage - 1, opts, opts.applyToAll); updateActive((t) => ({ pdfData: new Uint8Array(b), revision: t.revision + 1 })); pushVersion("Crop", b); setCropOpen(false); }, [tab, updateActive, pushVersion]);
  const handleFlatten = useCallback(async () => { if (!tab?.pdfData) return; const b = await flattenPdf(tab.pdfData, getAnnotations()); setAnnotations({}); updateActive((t) => ({ pdfData: new Uint8Array(b), revision: t.revision + 1 })); pushVersion("Flatten", b); }, [tab, getAnnotations, setAnnotations, updateActive, pushVersion]);

  const handlePageLabels = useCallback(async (config) => {
    if (!tab?.pdfData || !config?.ranges) return;
    const pdfDoc = await PDFDocument.load(tab.pdfData);
    const catalog = pdfDoc.catalog;
    const context = pdfDoc.context;
    // Build the Nums array for the PageLabels number tree
    const numsArray = [];
    for (const range of config.ranges) {
      numsArray.push(PDFNumber.of((range.startPage || 1) - 1));
      const labelDict = context.obj({});
      if (range.style) {
        const styleMap = { decimal: "D", romanUpper: "R", romanLower: "r", alphaUpper: "A", alphaLower: "a" };
        const s = styleMap[range.style] || range.style;
        labelDict.set(PDFName.of("S"), PDFName.of(s));
      }
      if (range.prefix) {
        labelDict.set(PDFName.of("P"), PDFString.of(range.prefix));
      }
      if (range.startNumber != null && range.startNumber !== 1) {
        labelDict.set(PDFName.of("St"), PDFNumber.of(range.startNumber));
      }
      numsArray.push(labelDict);
    }
    const numsArrayObj = PDFArray.withContext(context);
    numsArray.forEach((item) => numsArrayObj.push(item));
    const pageLabelsDict = context.obj({});
    pageLabelsDict.set(PDFName.of("Nums"), numsArrayObj);
    catalog.set(PDFName.of("PageLabels"), pageLabelsDict);
    const b = await pdfDoc.save();
    updateActive((t) => ({ pdfData: new Uint8Array(b), revision: t.revision + 1, modified: true }));
    pushVersion("Page Labels", b);
    setPageLabelsOpen(false);
  }, [tab, updateActive, pushVersion]);

  const themeValue = useMemo(() => ({ theme, toggle }), [theme, toggle]);

  // No tabs open — show upload screen
  if (tabs.length === 0) {
    return (
      <ThemeContext.Provider value={themeValue}>
        {recoveryPrompt && (
          <div className="recovery-banner">
            <span>Unsaved work found: <strong>{recoveryPrompt.name}</strong>. Recover?</span>
            <button className="recovery-btn-primary" onClick={handleRecover}>Recover</button>
            <button className="recovery-btn-dismiss" onClick={handleDismissRecovery}>Dismiss</button>
          </div>
        )}
        <UploadScreen onFileUpload={handleFileUpload} />
      </ThemeContext.Provider>
    );
  }

  return (
    <ThemeContext.Provider value={themeValue}>
    <div className={`flex h-screen flex-col theme-app ${activeTool === "textselect" ? "text-select-mode" : ""}`}>
      {recoveryPrompt && (
        <div className="recovery-banner">
          <span>Unsaved work found: <strong>{recoveryPrompt.name}</strong>. Recover?</span>
          <button className="recovery-btn-primary" onClick={handleRecover}>Recover</button>
          <button className="recovery-btn-dismiss" onClick={handleDismissRecovery}>Dismiss</button>
        </div>
      )}
      {autosaveToast && <div className="autosave-toast">Auto-saved</div>}
      <TabBar
        tabs={tabs}
        activeTabId={activeTabId}
        onSelectTab={setActiveTabId}
        onCloseTab={handleCloseTab}
        onNewTab={handleNewTab}
      />
      {tab && (
        <>
          <TopBar fileName={tab.name} currentPage={tab.currentPage} totalPages={tab.totalPages} zoom={tab.zoom} saving={saving}
            onZoomChange={(fn) => updateActive((t) => ({ zoom: typeof fn === "function" ? fn(t.zoom) : fn }))}
            onPageChange={(fn) => updateActive((t) => ({ currentPage: typeof fn === "function" ? fn(t.currentPage) : fn }))}
            onReset={() => handleCloseTab(tab.id)} onSave={handleSave} onExport={handleExportPdf}
            onRotatePage={handleRotatePage} onMergePdfs={handleMergePdfs}
            onOpenSplit={() => setSplitOpen(true)} onOpenWatermark={() => setWatermarkOpen(true)} onOpenSignature={() => setSignatureOpen(true)}
            onOpenBatch={() => setBatchOpen(true)} onOpenExportDialog={() => setExportOpen(true)} onOpenSearch={() => setSearchOpen((s) => !s)}
            onOpenStamps={() => setStampOpen(true)} onOpenHeaderFooter={() => setHfOpen(true)} onOpenCompare={() => setCompareOpen(true)}
            onOpenAi={() => setAiOpen((o) => !o)} onOpenComments={() => setCommentsOpen((o) => !o)} onCompress={handleCompress}
            collabBar={<CollabBar enabled={collabEnabled} onToggle={() => setCollabEnabled((e) => !e)} peers={collab.peers} myInfo={collab.myInfo} roomId={collabRoom} />}
            onOpenPageNumbers={() => setPageNumOpen(true)} onOpenCrop={() => setCropOpen(true)} onFlatten={handleFlatten}
            onOpenBookmarks={() => setBookmarksOpen((o) => !o)} onOpenAttachments={() => setAttachmentsOpen((o) => !o)} onOpenPageLabels={() => setPageLabelsOpen(true)}
            onOpenImages={() => setImageExtOpen(true)} onOpenTts={() => { if (ttsOpen) window.speechSynthesis?.cancel(); setTtsOpen((o) => !o); }} onOpenLinks={() => setLinkEditorOpen(true)}
            onOpenTables={() => setTableDetOpen(true)} onOpenFormCreator={() => setFormCreatorOpen(true)} onOpenFormExport={() => setFormExportOpen(true)}
            onOpenCompliance={() => setComplianceOpen(true)} onOpenA11y={() => setA11yOpen(true)} onOpenDiff={() => setDiffOpen(true)}
            onOpenTemplates={() => setTemplatesOpen(true)} onOpenMailMerge={() => setMailMergeOpen(true)}
          />
          <div className="flex flex-1 overflow-hidden editor-content-area">
            <Toolbar activeTool={activeTool} onToolChange={setActiveTool}
              strokeColor={strokeColor} fillColor={fillColor} fontSize={fontSize} fontFamily={fontFamily} strokeWidth={strokeWidth}
              bold={bold} italic={italic} underlineFmt={underlineFmt} textAlign={textAlign} lineHeight={lineHeight}
              onStrokeColorChange={setStrokeColor} onFillColorChange={setFillColor} onFontSizeChange={setFontSize} onFontFamilyChange={setFontFamily} onStrokeWidthChange={setStrokeWidth}
              undoRedoRef={undoRedoRef} onImageUpload={(url) => setPendingImage(url)}
              onToggleBold={() => setBold((b) => !b)} onToggleItalic={() => setItalic((i) => !i)} onToggleUnderline={() => setUnderlineFmt((u) => !u)}
              onAlignChange={setTextAlign} onLineHeightChange={setLineHeight}
              gridOn={gridOn} onToggleGrid={() => setGridOn((g) => !g)}
              onToggleLock={() => {
                const fns = undoRedoRef.current;
                if (fns?.toggleLock) fns.toggleLock();
              }}
              onUndo={() => { if (undoRedoRef.current?.canUndo?.()) undoRedoRef.current.undo(); else pdfUndo(); }}
              onRedo={() => { if (undoRedoRef.current?.canRedo?.()) undoRedoRef.current.redo(); else pdfRedo(); }}
            />
            {(!isMobile || showThumbnails) && (
              <div className="page-thumbnails-sidebar h-full overflow-hidden">
                <PageThumbnails pdfData={tab.pdfData} currentPage={tab.currentPage} totalPages={tab.totalPages}
                  onPageSelect={(p) => updateActive({ currentPage: p })}
                  onDeletePage={handleDeletePage} onMovePage={handleMovePage} onRotatePage={handleRotatePage} onInsertBlank={handleInsertBlank} />
              </div>
            )}
            <PdfViewer pdfData={tab.pdfData} activeTool={activeTool} currentPage={tab.currentPage} zoom={tab.zoom} revision={tab.revision}
              onPageChange={(fn) => updateActive((t) => ({ currentPage: typeof fn === "function" ? fn(t.currentPage) : fn }))}
              onTotalPagesChange={(n) => updateActive({ totalPages: n })}
              onPdfDataChange={handlePdfDataChange} onToolChange={setActiveTool}
              annotationsRef={{ get current() { return getAnnotations(); }, set current(v) { setAnnotations(v); } }}
              strokeColor={strokeColor} fillColor={fillColor} fontSize={fontSize} fontFamily={fontFamily} strokeWidth={strokeWidth}
              bold={bold} italic={italic} underlineFmt={underlineFmt} textAlign={textAlign} lineHeight={lineHeight}
              undoRedoRef={undoRedoRef} pendingImage={pendingImage} onImagePlaced={() => setPendingImage(null)}
              cursors={collab.cursors} sendCursor={collab.sendCursor} collabEnabled={collabEnabled} sendAnnotationUpdate={collab.sendAnnotationUpdate}
              searchOpen={searchOpen} onSearchClose={(open) => setSearchOpen(open ?? false)}
              gridOn={gridOn}
            />
            {aiOpen && <Suspense fallback={null}><AiPanel isOpen={aiOpen} onClose={() => setAiOpen(false)} pageText={pageText} pdfData={tab.pdfData} pageIndex={tab.currentPage - 1} onPdfDataChange={handlePdfDataChange} /></Suspense>}
            <CommentsPanel isOpen={commentsOpen} onToggle={() => setCommentsOpen((o) => !o)} comments={tab.comments} onAddComment={handleAddComment} onResolve={handleResolve} onReply={handleReply} currentPage={tab.currentPage} />
            <BookmarksPanel isOpen={bookmarksOpen} onToggle={() => setBookmarksOpen((o) => !o)} pdfData={tab.pdfData} onPdfDataChange={handlePdfDataChange} onNavigateToPage={(p) => updateActive({ currentPage: p })} />
            <AttachmentsPanel isOpen={attachmentsOpen} onToggle={() => setAttachmentsOpen((o) => !o)} pdfData={tab.pdfData} onPdfDataChange={handlePdfDataChange} />
            <VersionHistory versions={tab.versions} currentIndex={tab.versionIndex} onRestore={handleRestoreVersion} isOpen={historyOpen} onToggle={() => setHistoryOpen((o) => !o)} />
          </div>
        </>
      )}
      <Suspense fallback={null}>
        {watermarkOpen && <WatermarkDialog isOpen onClose={() => setWatermarkOpen(false)} onApply={handleWatermark} />}
        {signatureOpen && <SignatureDialog isOpen onClose={() => setSignatureOpen(false)} onApply={handleSignature} />}
        {splitOpen && <SplitDialog isOpen onClose={() => setSplitOpen(false)} totalPages={tab?.totalPages || 0} onSplit={handleSplit} />}
        {batchOpen && <BatchDialog isOpen onClose={() => setBatchOpen(false)} />}
        {exportOpen && <ExportDialog isOpen onClose={() => setExportOpen(false)} onExportImage={handleExportImage} onExportPdf={handleExportPdf} currentPage={tab?.currentPage || 1} totalPages={tab?.totalPages || 0} pdfData={tab?.pdfData} onFlatten={handleFlatten} />}
        {stampOpen && <StampLibrary isOpen onClose={() => setStampOpen(false)} onStamp={handleStamp} />}
        {hfOpen && <HeaderFooterDialog isOpen onClose={() => setHfOpen(false)} onApply={handleHeaderFooter} totalPages={tab?.totalPages || 0} />}
        {compareOpen && <CompareDialog isOpen onClose={() => setCompareOpen(false)} currentPdfData={tab?.pdfData} />}
        {pageNumOpen && <PageNumberDialog isOpen onClose={() => setPageNumOpen(false)} onApply={handlePageNumbers} totalPages={tab?.totalPages || 0} />}
        {cropOpen && <CropDialog isOpen onClose={() => setCropOpen(false)} onApply={handleCrop} currentPage={tab?.currentPage || 1} totalPages={tab?.totalPages || 0} />}
        {pageLabelsOpen && <PageLabelsDialog isOpen onClose={() => setPageLabelsOpen(false)} onApply={handlePageLabels} totalPages={tab?.totalPages || 0} currentPage={tab?.currentPage || 1} />}
        {imageExtOpen && <ImageExtractor isOpen onClose={() => setImageExtOpen(false)} pdfData={tab?.pdfData} />}
        {linkEditorOpen && <LinkEditor isOpen onClose={() => setLinkEditorOpen(false)} pdfData={tab?.pdfData} pageIndex={(tab?.currentPage || 1) - 1} onPdfDataChange={handlePdfDataChange} />}
        {tableDetOpen && <TableDetector isOpen onClose={() => setTableDetOpen(false)} pageText={pageText} />}
        {formCreatorOpen && <FormFieldCreator isOpen onClose={() => setFormCreatorOpen(false)} pdfData={tab?.pdfData} pageIndex={(tab?.currentPage || 1) - 1} onPdfDataChange={handlePdfDataChange} zoom={tab?.zoom || 1} />}
        {formExportOpen && <FormDataExport isOpen onClose={() => setFormExportOpen(false)} pdfData={tab?.pdfData} />}
        {complianceOpen && <ComplianceChecker isOpen onClose={() => setComplianceOpen(false)} pdfData={tab?.pdfData} />}
        {a11yOpen && <AccessibilityChecker isOpen onClose={() => setA11yOpen(false)} pdfData={tab?.pdfData} pageText={pageText} />}
        {diffOpen && <DiffViewer isOpen onClose={() => setDiffOpen(false)} currentPdfData={tab?.pdfData} />}
        {templatesOpen && <PageTemplates isOpen onClose={() => setTemplatesOpen(false)} onApply={async ({ template, pageSize }) => { const b = await createFromTemplate(template, pageSize); const file = new File([b], `${template}.pdf`, { type: "application/pdf" }); handleNewTab(file); setTemplatesOpen(false); }} />}
        {mailMergeOpen && <MailMerge isOpen onClose={() => setMailMergeOpen(false)} pdfData={tab?.pdfData} />}
      </Suspense>
      <Suspense fallback={null}><TextToSpeech isOpen={ttsOpen} onToggle={() => { window.speechSynthesis?.cancel(); setTtsOpen(false); }} pageText={pageText} /></Suspense>
      <ShortcutsModal isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
    </ThemeContext.Provider>
  );
}
