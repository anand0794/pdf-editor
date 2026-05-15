import { useState, useEffect, useCallback } from "react";
import { Bookmark, ChevronRight, ChevronDown, Plus, Trash2, X, FileText } from "lucide-react";
import { PDFDocument, PDFName, PDFString, PDFArray, PDFDict, PDFNumber } from "pdf-lib";

async function readBookmarks(pdfData) {
  if (!pdfData) return [];
  try {
    const pdfDoc = await PDFDocument.load(pdfData, { ignoreEncryption: true });
    const catalog = pdfDoc.catalog;
    const outlinesRef = catalog.get(PDFName.of("Outlines"));
    if (!outlinesRef) return [];
    const outlines = catalog.context.lookup(outlinesRef);
    if (!outlines) return [];

    const bookmarks = [];
    let idCounter = 1;

    const getPageIndex = (dest) => {
      if (!dest) return 0;
      try {
        const resolved = dest instanceof PDFArray ? dest : catalog.context.lookup(dest);
        if (resolved instanceof PDFArray && resolved.size() > 0) {
          const pageRef = resolved.get(0);
          const pages = pdfDoc.getPages();
          for (let i = 0; i < pages.length; i++) {
            if (pages[i].ref === pageRef) return i;
          }
        }
      } catch {}
      return 0;
    };

    const traverse = (itemRef, depth) => {
      if (!itemRef) return;
      let current = catalog.context.lookup(itemRef);
      if (!current) return;
      let safety = 500;
      while (current && safety-- > 0) {
        const titleObj = current.get(PDFName.of("Title"));
        const title = titleObj ? titleObj.decodeText?.() || titleObj.toString().replace(/^\(|\)$/g, "") : "Untitled";

        let page = 0;
        const dest = current.get(PDFName.of("Dest"));
        const action = current.get(PDFName.of("A"));
        if (dest) {
          page = getPageIndex(dest);
        } else if (action) {
          const actionDict = catalog.context.lookup(action);
          if (actionDict) {
            const actionDest = actionDict.get(PDFName.of("D"));
            if (actionDest) page = getPageIndex(actionDest);
          }
        }

        const bookmark = { id: idCounter++, title, page, children: [], depth };

        const firstChild = current.get(PDFName.of("First"));
        if (firstChild) {
          const childBookmarks = [];
          let childRef = firstChild;
          let childSafety = 500;
          let childNode = catalog.context.lookup(childRef);
          while (childNode && childSafety-- > 0) {
            const cTitle = childNode.get(PDFName.of("Title"));
            const cTitleStr = cTitle ? cTitle.decodeText?.() || cTitle.toString().replace(/^\(|\)$/g, "") : "Untitled";
            let cPage = 0;
            const cDest = childNode.get(PDFName.of("Dest"));
            const cAction = childNode.get(PDFName.of("A"));
            if (cDest) cPage = getPageIndex(cDest);
            else if (cAction) {
              const cActionDict = catalog.context.lookup(cAction);
              if (cActionDict) {
                const cActionDest = cActionDict.get(PDFName.of("D"));
                if (cActionDest) cPage = getPageIndex(cActionDest);
              }
            }
            const child = { id: idCounter++, title: cTitleStr, page: cPage, children: [], depth: depth + 1 };
            childBookmarks.push(child);

            const nextRef = childNode.get(PDFName.of("Next"));
            if (!nextRef) break;
            childNode = catalog.context.lookup(nextRef);
          }
          bookmark.children = childBookmarks;
        }

        bookmarks.push(bookmark);

        const nextRef = current.get(PDFName.of("Next"));
        if (!nextRef) break;
        current = catalog.context.lookup(nextRef);
      }
    };

    const firstRef = outlines.get(PDFName.of("First"));
    if (firstRef) traverse(firstRef, 0);
    return bookmarks;
  } catch (e) {
    console.warn("Failed to read bookmarks:", e);
    return [];
  }
}

async function addBookmarkToPdf(pdfData, title, pageIndex) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const catalog = pdfDoc.catalog;
  const context = pdfDoc.context;
  const pages = pdfDoc.getPages();
  const targetPageRef = pages[Math.min(pageIndex, pages.length - 1)].ref;

  const destArray = context.obj([targetPageRef, PDFName.of("Fit")]);

  let outlinesRef = catalog.get(PDFName.of("Outlines"));
  let outlines;

  if (!outlinesRef) {
    outlines = context.obj({
      Type: "Outlines",
      Count: 0,
    });
    outlinesRef = context.register(outlines);
    catalog.set(PDFName.of("Outlines"), outlinesRef);
  } else {
    outlines = context.lookup(outlinesRef);
  }

  const newItem = context.obj({});
  newItem.set(PDFName.of("Title"), PDFString.of(title));
  newItem.set(PDFName.of("Parent"), outlinesRef);
  newItem.set(PDFName.of("Dest"), destArray);

  const newItemRef = context.register(newItem);

  const lastRef = outlines.get(PDFName.of("Last"));
  if (lastRef) {
    const lastItem = context.lookup(lastRef);
    lastItem.set(PDFName.of("Next"), newItemRef);
    newItem.set(PDFName.of("Prev"), lastRef);
  } else {
    outlines.set(PDFName.of("First"), newItemRef);
  }
  outlines.set(PDFName.of("Last"), newItemRef);

  const currentCount = outlines.get(PDFName.of("Count"));
  const countVal = currentCount instanceof PDFNumber ? currentCount.asNumber() : 0;
  outlines.set(PDFName.of("Count"), PDFNumber.of(countVal + 1));

  return pdfDoc.save();
}

async function removeBookmarkFromPdf(pdfData, bookmarkIndex) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const catalog = pdfDoc.catalog;
  const context = pdfDoc.context;

  const outlinesRef = catalog.get(PDFName.of("Outlines"));
  if (!outlinesRef) return pdfDoc.save();
  const outlines = context.lookup(outlinesRef);
  if (!outlines) return pdfDoc.save();

  let current = outlines.get(PDFName.of("First"));
  if (!current) return pdfDoc.save();

  let idx = 0;
  let node = context.lookup(current);
  let nodeRef = current;
  while (node && idx < bookmarkIndex) {
    const nextRef = node.get(PDFName.of("Next"));
    if (!nextRef) break;
    nodeRef = nextRef;
    node = context.lookup(nextRef);
    idx++;
  }

  if (idx !== bookmarkIndex || !node) return pdfDoc.save();

  const prevRef = node.get(PDFName.of("Prev"));
  const nextRef = node.get(PDFName.of("Next"));

  if (prevRef && nextRef) {
    const prevNode = context.lookup(prevRef);
    const nextNode = context.lookup(nextRef);
    prevNode.set(PDFName.of("Next"), nextRef);
    nextNode.set(PDFName.of("Prev"), prevRef);
  } else if (prevRef) {
    const prevNode = context.lookup(prevRef);
    prevNode.delete(PDFName.of("Next"));
    outlines.set(PDFName.of("Last"), prevRef);
  } else if (nextRef) {
    const nextNode = context.lookup(nextRef);
    nextNode.delete(PDFName.of("Prev"));
    outlines.set(PDFName.of("First"), nextRef);
  } else {
    outlines.delete(PDFName.of("First"));
    outlines.delete(PDFName.of("Last"));
  }

  const currentCount = outlines.get(PDFName.of("Count"));
  const countVal = currentCount instanceof PDFNumber ? currentCount.asNumber() : 1;
  outlines.set(PDFName.of("Count"), PDFNumber.of(Math.max(0, countVal - 1)));

  return pdfDoc.save();
}

function BookmarkItem({ bookmark, expanded, onToggle, onNavigate, onDelete, flatIndex }) {
  const hasChildren = bookmark.children && bookmark.children.length > 0;
  const isExpanded = expanded[bookmark.id];

  return (
    <div style={{ paddingLeft: bookmark.depth * 12 }}>
      <div className="group flex items-center gap-1 rounded px-1.5 py-1 hover:theme-surface-2">
        {hasChildren ? (
          <button onClick={() => onToggle(bookmark.id)} className="shrink-0 theme-text-muted hover:theme-text">
            {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </button>
        ) : (
          <span className="w-3 shrink-0" />
        )}
        <button
          onClick={() => onNavigate(bookmark.page + 1)}
          className="flex-1 truncate text-left text-xs theme-text hover:text-blue-400"
          title={`${bookmark.title} — Page ${bookmark.page + 1}`}
        >
          {bookmark.title}
        </button>
        <span className="shrink-0 text-[9px] theme-text-muted">p{bookmark.page + 1}</span>
        <button
          onClick={() => onDelete(flatIndex)}
          className="shrink-0 opacity-0 group-hover:opacity-100 rounded p-0.5 theme-text-muted hover:text-red-400"
          title="Delete bookmark"
        >
          <Trash2 className="h-2.5 w-2.5" />
        </button>
      </div>
      {hasChildren && isExpanded && bookmark.children.map((child, ci) => (
        <BookmarkItem
          key={child.id}
          bookmark={child}
          expanded={expanded}
          onToggle={onToggle}
          onNavigate={onNavigate}
          onDelete={onDelete}
          flatIndex={flatIndex + ci + 1}
        />
      ))}
    </div>
  );
}

export default function BookmarksPanel({ isOpen, onToggle, pdfData, onPdfDataChange, onNavigateToPage }) {
  const [bookmarks, setBookmarks] = useState([]);
  const [expanded, setExpanded] = useState({});
  const [newTitle, setNewTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!pdfData) { setBookmarks([]); return; }
    let cancelled = false;
    setLoading(true);
    readBookmarks(pdfData).then((bm) => {
      if (!cancelled) {
        setBookmarks(bm);
        const exp = {};
        bm.forEach((b) => { exp[b.id] = true; });
        setExpanded(exp);
      }
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [pdfData]);

  const handleToggleExpand = useCallback((id) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const handleNavigate = useCallback((page) => {
    if (onNavigateToPage) onNavigateToPage(page);
  }, [onNavigateToPage]);

  const handleAdd = useCallback(async () => {
    if (!newTitle.trim() || !pdfData) return;
    setAdding(true);
    try {
      const currentPage = 0;
      const newData = await addBookmarkToPdf(pdfData, newTitle.trim(), currentPage);
      onPdfDataChange(new Uint8Array(newData));
      setNewTitle("");
    } catch (e) {
      console.error("Failed to add bookmark:", e);
    } finally {
      setAdding(false);
    }
  }, [newTitle, pdfData, onPdfDataChange]);

  const handleDelete = useCallback(async (flatIndex) => {
    if (!pdfData) return;
    try {
      const newData = await removeBookmarkFromPdf(pdfData, flatIndex);
      onPdfDataChange(new Uint8Array(newData));
    } catch (e) {
      console.error("Failed to delete bookmark:", e);
    }
  }, [pdfData, onPdfDataChange]);

  if (!isOpen) {
    return (
      <button
        onClick={onToggle}
        className="absolute right-4 z-20 flex items-center gap-1.5 rounded-lg theme-surface-2 px-3 py-2 text-xs theme-text shadow-lg theme-hover"
        style={{ bottom: 168 }}
      >
        <Bookmark className="h-3.5 w-3.5" /> Bookmarks ({bookmarks.length})
      </button>
    );
  }

  return (
    <aside className="flex w-60 shrink-0 flex-col border-l theme-border theme-surface">
      <div className="flex items-center justify-between border-b theme-border px-3 py-2">
        <span className="text-[11px] font-medium uppercase tracking-wider theme-text-muted">
          Bookmarks / Outline
        </span>
        <button onClick={onToggle} className="theme-text-muted hover:theme-text">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {loading && (
          <p className="px-2 py-4 text-[11px] theme-text-muted">Loading bookmarks...</p>
        )}
        {!loading && bookmarks.length === 0 && (
          <div className="px-2 py-4 text-center">
            <FileText className="mx-auto h-6 w-6 theme-text-muted opacity-40" />
            <p className="mt-1 text-[11px] theme-text-muted">No bookmarks found.</p>
          </div>
        )}
        {!loading && bookmarks.map((bm, i) => {
          let flatIdx = 0;
          for (let j = 0; j < i; j++) {
            flatIdx += 1 + (bookmarks[j].children?.length || 0);
          }
          return (
            <BookmarkItem
              key={bm.id}
              bookmark={bm}
              expanded={expanded}
              onToggle={handleToggleExpand}
              onNavigate={handleNavigate}
              onDelete={handleDelete}
              flatIndex={flatIdx}
            />
          );
        })}
      </div>

      <div className="border-t theme-border p-2">
        <div className="flex gap-1">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            placeholder="Bookmark title..."
            className="flex-1 rounded theme-surface-2 px-2 py-1.5 text-xs theme-text outline-none"
          />
          <button
            onClick={handleAdd}
            disabled={adding || !newTitle.trim()}
            className="rounded bg-blue-600 px-2 py-1.5 text-white hover:bg-blue-500 disabled:opacity-50"
            title="Add bookmark for current page"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>
    </aside>
  );
}
