import { useRef, useState } from "react";
import Tooltip from "./Tooltip";
import { useTheme } from "../hooks/useTheme";
import {
  ZoomIn, ZoomOut, Download, Save, X, ChevronLeft, ChevronRight, Loader2,
  RotateCw, Merge, Scissors, Droplets, PenTool, Layers, FileDown, Search,
  Bot, MessageCircle, Stamp, FileText, GitCompare, Sun, Moon, Hash, Crop, Combine,
  Bookmark, Paperclip, Tag, Image, Volume2, Link2, Table, FormInput, FileSpreadsheet,
  ShieldCheck, Accessibility, GitPullRequest, LayoutTemplate, MailPlus, MoreHorizontal,
} from "lucide-react";

export default function TopBar({ fileName, currentPage, totalPages, zoom, saving, onZoomChange, onPageChange, onReset, onSave, onExport, onRotatePage, onMergePdfs, collabBar, onOpenSplit, onOpenWatermark, onOpenSignature, onOpenBatch, onOpenExportDialog, onOpenSearch, onOpenStamps, onOpenHeaderFooter, onOpenCompare, onOpenAi, onOpenComments, onCompress, onOpenPageNumbers, onOpenCrop, onFlatten, onOpenBookmarks, onOpenAttachments, onOpenPageLabels, onOpenImages, onOpenTts, onOpenLinks, onOpenTables, onOpenFormCreator, onOpenFormExport, onOpenCompliance, onOpenA11y, onOpenDiff, onOpenTemplates, onOpenMailMerge }) {
  const mergeRef = useRef(null);
  const { theme, toggle } = useTheme();
  const [moreOpen, setMoreOpen] = useState(false);

  const Sep = () => <div className="mx-0.5 h-4 w-px shrink-0 hidden md:block" style={{ background: "var(--border)" }} />;
  const Ib = ({ tip, onClick, disabled, children, shortcut, accent, className: extraCls }) => (
    <Tooltip content={tip} shortcut={shortcut}>
      <button onClick={onClick} disabled={disabled} className={`icon-btn ${extraCls || ""}`} style={accent ? { color: "var(--accent)" } : undefined}>
        {children}
      </button>
    </Tooltip>
  );
  const ic = "h-[15px] w-[15px]";

  // More menu items (hidden on mobile, shown in overflow menu)
  const moreMenuItems = [
    { tip: "Rotate 90°", onClick: () => onRotatePage(currentPage - 1, 90), icon: RotateCw },
    { tip: "Search", onClick: onOpenSearch, icon: Search },
    { tip: "Merge", onClick: () => mergeRef.current?.click(), icon: Merge },
    { tip: "Split", onClick: onOpenSplit, icon: Scissors },
    { tip: "Page #", onClick: onOpenPageNumbers, icon: Hash },
    { tip: "Crop", onClick: onOpenCrop, icon: Crop },
    { tip: "Labels", onClick: onOpenPageLabels, icon: Tag },
    { tip: "Watermark", onClick: onOpenWatermark, icon: Droplets },
    { tip: "Sign", onClick: onOpenSignature, icon: PenTool },
    { tip: "Stamps", onClick: onOpenStamps, icon: Stamp },
    { tip: "H/F", onClick: onOpenHeaderFooter, icon: FileText },
    { tip: "Flatten", onClick: onFlatten, icon: Combine },
    { tip: "Bookmarks", onClick: onOpenBookmarks, icon: Bookmark },
    { tip: "Attach", onClick: onOpenAttachments, icon: Paperclip },
    { tip: "Links", onClick: onOpenLinks, icon: Link2 },
    { tip: "Images", onClick: onOpenImages, icon: Image },
    { tip: "Read Aloud", onClick: onOpenTts, icon: Volume2 },
    { tip: "Tables", onClick: onOpenTables, icon: Table },
    { tip: "Forms", onClick: onOpenFormCreator, icon: FormInput },
    { tip: "Form Data", onClick: onOpenFormExport, icon: FileSpreadsheet },
    { tip: "PDF/A", onClick: onOpenCompliance, icon: ShieldCheck },
    { tip: "A11y", onClick: onOpenA11y, icon: Accessibility },
    { tip: "Compare", onClick: onOpenCompare, icon: GitCompare },
    { tip: "Diff", onClick: onOpenDiff, icon: GitPullRequest },
    { tip: "Batch", onClick: onOpenBatch, icon: Layers },
    { tip: "Templates", onClick: onOpenTemplates, icon: LayoutTemplate },
    { tip: "Mail Merge", onClick: onOpenMailMerge, icon: MailPlus },
    { tip: "Compress", onClick: onCompress, icon: FileDown },
    { tip: "AI", onClick: onOpenAi, icon: Bot },
    { tip: "Comments", onClick: onOpenComments, icon: MessageCircle },
  ];

  return (
    <header className="topbar-header sticky top-0 z-40 flex h-10 shrink-0 items-center border-b px-2 theme-surface theme-border overflow-x-auto">
      <input ref={mergeRef} type="file" accept=".pdf" multiple onChange={(e) => {
        const fl = Array.from(e.target.files || []);
        if (!fl.length) return;
        Promise.all(fl.map((f) => new Promise((r) => { const rd = new FileReader(); rd.onload = (ev) => r(new Uint8Array(ev.target.result)); rd.readAsArrayBuffer(f); }))).then((a) => onMergePdfs(a));
        e.target.value = "";
      }} className="hidden" />

      {/* Navigation - always visible */}
      <Ib tip="Close Tab" onClick={onReset}><X className={ic} /></Ib>
      <span className="mx-1 max-w-[100px] truncate text-[10px] font-semibold theme-text shrink-0 hidden sm:inline">{fileName}</span>
      <Sep />
      <Ib tip="Previous" onClick={() => onPageChange((p) => Math.max(1, p - 1))} disabled={currentPage <= 1} shortcut="←"><ChevronLeft className={ic} /></Ib>
      <span className="min-w-[3rem] text-center text-[10px] font-medium theme-text-2 shrink-0">{currentPage}/{totalPages}</span>
      <Ib tip="Next" onClick={() => onPageChange((p) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages} shortcut="→"><ChevronRight className={ic} /></Ib>
      <Sep />
      <Ib tip="Zoom Out" onClick={() => onZoomChange((z) => Math.max(z - 0.25, 0.25))}><ZoomOut className={ic} /></Ib>
      <select value={Math.round(zoom * 100)} onChange={(e) => onZoomChange(+e.target.value / 100)}
        className="theme-input w-12 rounded px-0.5 py-0.5 text-[9px] text-center outline-none border cursor-pointer shrink-0">
        {[50,75,100,125,150,200,300].map((v) => <option key={v} value={v}>{v}%</option>)}
      </select>
      <Ib tip="Zoom In" onClick={() => onZoomChange((z) => Math.min(z + 0.25, 3))}><ZoomIn className={ic} /></Ib>
      <Sep />

      {/* Core tools - hidden on mobile, visible on tablet+ */}
      <div className="hidden md:flex items-center">
        <Ib tip="Rotate 90°" onClick={() => onRotatePage(currentPage - 1, 90)}><RotateCw className={ic} /></Ib>
        <Ib tip="Search" onClick={onOpenSearch} shortcut="Ctrl+F"><Search className={ic} /></Ib>
        <Sep />

        {/* Pages */}
        <Ib tip="Merge" onClick={() => mergeRef.current?.click()}><Merge className={ic} /></Ib>
        <Ib tip="Split" onClick={onOpenSplit}><Scissors className={ic} /></Ib>
        <Ib tip="Page #" onClick={onOpenPageNumbers}><Hash className={ic} /></Ib>
        <Ib tip="Crop" onClick={onOpenCrop}><Crop className={ic} /></Ib>
        <Ib tip="Labels" onClick={onOpenPageLabels}><Tag className={ic} /></Ib>
        <Sep />

        {/* Annotate */}
        <Ib tip="Watermark" onClick={onOpenWatermark}><Droplets className={ic} /></Ib>
        <Ib tip="Sign" onClick={onOpenSignature}><PenTool className={ic} /></Ib>
        <Ib tip="Stamps" onClick={onOpenStamps}><Stamp className={ic} /></Ib>
        <Ib tip="H/F" onClick={onOpenHeaderFooter}><FileText className={ic} /></Ib>
        <Ib tip="Flatten" onClick={onFlatten}><Combine className={ic} /></Ib>
        <Ib tip="Bookmarks" onClick={onOpenBookmarks}><Bookmark className={ic} /></Ib>
        <Ib tip="Attach" onClick={onOpenAttachments}><Paperclip className={ic} /></Ib>
        <Ib tip="Links" onClick={onOpenLinks}><Link2 className={ic} /></Ib>
        <Sep />

        {/* Tools */}
        <Ib tip="Images" onClick={onOpenImages}><Image className={ic} /></Ib>
        <Ib tip="Read Aloud" onClick={onOpenTts}><Volume2 className={ic} /></Ib>
        <Ib tip="Tables" onClick={onOpenTables}><Table className={ic} /></Ib>
        <Ib tip="Forms" onClick={onOpenFormCreator}><FormInput className={ic} /></Ib>
        <Ib tip="Form Data" onClick={onOpenFormExport}><FileSpreadsheet className={ic} /></Ib>
        <Sep />

        {/* Inspect */}
        <Ib tip="PDF/A" onClick={onOpenCompliance}><ShieldCheck className={ic} /></Ib>
        <Ib tip="A11y" onClick={onOpenA11y}><Accessibility className={ic} /></Ib>
        <Ib tip="Compare" onClick={onOpenCompare}><GitCompare className={ic} /></Ib>
        <Ib tip="Diff" onClick={onOpenDiff}><GitPullRequest className={ic} /></Ib>
        <Ib tip="Batch" onClick={onOpenBatch}><Layers className={ic} /></Ib>
        <Ib tip="Templates" onClick={onOpenTemplates}><LayoutTemplate className={ic} /></Ib>
        <Ib tip="Mail Merge" onClick={onOpenMailMerge}><MailPlus className={ic} /></Ib>
        <Sep />
      </div>

      {/* Spacer pushes right side */}
      <div className="flex-1" />

      {/* Primary actions - always visible */}
      <Ib tip="Save" onClick={onSave} disabled={saving}>{saving ? <Loader2 className={`${ic} animate-spin`} /> : <Save className={ic} />}</Ib>
      <Ib tip="Export" onClick={onOpenExportDialog} disabled={saving}><Download className={ic} /></Ib>
      <span className="hidden md:inline-flex">
        <Ib tip="Compress" onClick={onCompress}><FileDown className={ic} /></Ib>
      </span>
      <Sep />
      <span className="hidden md:inline-flex">
        <Ib tip="AI" onClick={onOpenAi} accent><Bot className={ic} /></Ib>
        <Ib tip="Comments" onClick={onOpenComments}><MessageCircle className={ic} /></Ib>
      </span>
      <Ib tip={theme === "dark" ? "Light" : "Dark"} onClick={toggle}>{theme === "dark" ? <Sun className={ic} /> : <Moon className={ic} />}</Ib>

      {/* More button - visible only on mobile/tablet */}
      <div className="relative md:hidden">
        <Ib tip="More" onClick={() => setMoreOpen((o) => !o)}><MoreHorizontal className={ic} /></Ib>
        {moreOpen && (
          <>
            <div className="fixed inset-0 z-50" onClick={() => setMoreOpen(false)} />
            <div className="fixed right-2 top-11 z-50 w-[calc(100vw-16px)] max-w-[280px] max-h-[70vh] overflow-y-auto rounded-xl border p-1.5 shadow-xl"
              style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>
              <div className="grid grid-cols-4 gap-1 mb-1">
                {moreMenuItems.map(({ tip, onClick, icon: Icon }) => (
                  <button key={tip} onClick={() => { onClick(); setMoreOpen(false); }}
                    className="flex flex-col items-center gap-1 rounded-lg p-2 text-center transition-colors"
                    style={{ color: "var(--text-secondary)" }}
                    onMouseEnter={(e) => e.currentTarget.style.background = "var(--bg-hover)"}
                    onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                    <Icon className="h-5 w-5 shrink-0" />
                    <span className="text-[8px] leading-tight">{tip}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {collabBar && <><Sep /><span className="hidden sm:inline-flex">{collabBar}</span></>}
    </header>
  );
}
