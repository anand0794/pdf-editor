import { useState, useEffect, useCallback, useRef } from "react";
import { Paperclip, Download, Trash2, Plus, X, File, FileImage, FileText as FileTextIcon } from "lucide-react";
import { PDFDocument, PDFName, PDFString, PDFDict, PDFArray, PDFHexString, PDFStream, PDFNumber } from "pdf-lib";

function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function getFileIcon(filename) {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (["png", "jpg", "jpeg", "gif", "bmp", "svg", "webp"].includes(ext)) return FileImage;
  if (["pdf", "doc", "docx", "txt", "rtf"].includes(ext)) return FileTextIcon;
  return File;
}

async function readAttachments(pdfData) {
  if (!pdfData) return [];
  try {
    const pdfDoc = await PDFDocument.load(pdfData, { ignoreEncryption: true });
    const catalog = pdfDoc.catalog;
    const context = pdfDoc.context;

    const namesRef = catalog.get(PDFName.of("Names"));
    if (!namesRef) return [];
    const names = context.lookup(namesRef);
    if (!names) return [];

    const embeddedFilesRef = names.get(PDFName.of("EmbeddedFiles"));
    if (!embeddedFilesRef) return [];
    const embeddedFiles = context.lookup(embeddedFilesRef);
    if (!embeddedFiles) return [];

    const attachments = [];
    let idCounter = 1;

    const processNamesArray = (namesArr) => {
      if (!namesArr) return;
      const resolved = namesArr instanceof PDFArray ? namesArr : context.lookup(namesArr);
      if (!(resolved instanceof PDFArray)) return;

      for (let i = 0; i < resolved.size(); i += 2) {
        const nameObj = resolved.get(i);
        const fileSpecRef = resolved.get(i + 1);
        if (!nameObj || !fileSpecRef) continue;

        const filename = nameObj instanceof PDFHexString
          ? nameObj.decodeText()
          : nameObj instanceof PDFString
            ? nameObj.decodeText?.() || nameObj.toString().replace(/^\(|\)$/g, "")
            : nameObj.toString();

        const fileSpec = context.lookup(fileSpecRef);
        if (!fileSpec) continue;

        let size = 0;
        let mimeType = "application/octet-stream";
        let data = null;

        const efRef = fileSpec.get(PDFName.of("EF"));
        if (efRef) {
          const ef = context.lookup(efRef);
          if (ef) {
            const fStreamRef = ef.get(PDFName.of("F"));
            if (fStreamRef) {
              const fStream = context.lookup(fStreamRef);
              if (fStream) {
                try {
                  const contents = fStream.getContents?.() || fStream.contents;
                  if (contents) {
                    size = contents.length;
                    data = new Uint8Array(contents);
                  }
                } catch {}
                const paramsRef = fStream.dict?.get?.(PDFName.of("Params")) || fStream.get?.(PDFName.of("Params"));
                if (paramsRef) {
                  const params = context.lookup(paramsRef);
                  if (params) {
                    const sizeObj = params.get(PDFName.of("Size"));
                    if (sizeObj instanceof PDFNumber) size = sizeObj.asNumber();
                  }
                }
              }
            }
          }
        }

        const ufName = fileSpec.get(PDFName.of("UF")) || fileSpec.get(PDFName.of("F"));
        const displayName = ufName
          ? (ufName.decodeText?.() || ufName.toString().replace(/^\(|\)$/g, ""))
          : filename;

        attachments.push({
          id: idCounter++,
          filename: displayName,
          size,
          mimeType,
          data,
          index: Math.floor(i / 2),
        });
      }
    };

    const namesArr = embeddedFiles.get(PDFName.of("Names"));
    if (namesArr) {
      processNamesArray(namesArr);
    }

    const kidsRef = embeddedFiles.get(PDFName.of("Kids"));
    if (kidsRef) {
      const kids = context.lookup(kidsRef);
      if (kids instanceof PDFArray) {
        for (let k = 0; k < kids.size(); k++) {
          const kid = context.lookup(kids.get(k));
          if (kid) {
            const kidNames = kid.get(PDFName.of("Names"));
            if (kidNames) processNamesArray(kidNames);
          }
        }
      }
    }

    return attachments;
  } catch (e) {
    console.warn("Failed to read attachments:", e);
    return [];
  }
}

async function addAttachmentToPdf(pdfData, file) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const context = pdfDoc.context;
  const catalog = pdfDoc.catalog;

  const fileBytes = new Uint8Array(await file.arrayBuffer());

  const fileStream = context.flateStream(fileBytes);
  const fileStreamRef = context.register(fileStream);

  const efDict = context.obj({});
  efDict.set(PDFName.of("F"), fileStreamRef);
  const efRef = context.register(efDict);

  const fileSpec = context.obj({
    Type: "Filespec",
  });
  fileSpec.set(PDFName.of("F"), PDFString.of(file.name));
  fileSpec.set(PDFName.of("UF"), PDFHexString.fromText(file.name));
  fileSpec.set(PDFName.of("EF"), efRef);
  const fileSpecRef = context.register(fileSpec);

  let namesRef = catalog.get(PDFName.of("Names"));
  let names;
  if (!namesRef) {
    names = context.obj({});
    namesRef = context.register(names);
    catalog.set(PDFName.of("Names"), namesRef);
  } else {
    names = context.lookup(namesRef);
  }

  let embeddedFilesRef = names.get(PDFName.of("EmbeddedFiles"));
  let embeddedFiles;
  if (!embeddedFilesRef) {
    const namesArray = context.obj([]);
    const namesArrayRef = context.register(namesArray);
    embeddedFiles = context.obj({});
    embeddedFiles.set(PDFName.of("Names"), namesArrayRef);
    embeddedFilesRef = context.register(embeddedFiles);
    names.set(PDFName.of("EmbeddedFiles"), embeddedFilesRef);
  } else {
    embeddedFiles = context.lookup(embeddedFilesRef);
  }

  let namesArr = embeddedFiles.get(PDFName.of("Names"));
  if (!namesArr) {
    const newArr = context.obj([]);
    const newArrRef = context.register(newArr);
    embeddedFiles.set(PDFName.of("Names"), newArrRef);
    namesArr = context.lookup(newArrRef);
  } else {
    namesArr = context.lookup(namesArr);
  }

  if (namesArr instanceof PDFArray) {
    namesArr.push(PDFHexString.fromText(file.name));
    namesArr.push(fileSpecRef);
  }

  return pdfDoc.save();
}

async function removeAttachmentFromPdf(pdfData, attachmentIndex) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const context = pdfDoc.context;
  const catalog = pdfDoc.catalog;

  const namesRef = catalog.get(PDFName.of("Names"));
  if (!namesRef) return pdfDoc.save();
  const names = context.lookup(namesRef);
  if (!names) return pdfDoc.save();

  const embeddedFilesRef = names.get(PDFName.of("EmbeddedFiles"));
  if (!embeddedFilesRef) return pdfDoc.save();
  const embeddedFiles = context.lookup(embeddedFilesRef);
  if (!embeddedFiles) return pdfDoc.save();

  const namesArrRef = embeddedFiles.get(PDFName.of("Names"));
  if (!namesArrRef) return pdfDoc.save();
  const namesArr = context.lookup(namesArrRef);
  if (!(namesArr instanceof PDFArray)) return pdfDoc.save();

  const removeIdx = attachmentIndex * 2;
  if (removeIdx + 1 >= namesArr.size()) return pdfDoc.save();

  const newEntries = [];
  for (let i = 0; i < namesArr.size(); i += 2) {
    if (Math.floor(i / 2) !== attachmentIndex) {
      newEntries.push(namesArr.get(i));
      newEntries.push(namesArr.get(i + 1));
    }
  }

  const newArr = context.obj([]);
  const newArrRef = context.register(newArr);
  const resolvedNewArr = context.lookup(newArrRef);
  for (const entry of newEntries) {
    resolvedNewArr.push(entry);
  }
  embeddedFiles.set(PDFName.of("Names"), newArrRef);

  return pdfDoc.save();
}

function downloadAttachment(attachment) {
  if (!attachment.data) return;
  const blob = new Blob([attachment.data], { type: attachment.mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = attachment.filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AttachmentsPanel({ isOpen, onToggle, pdfData, onPdfDataChange }) {
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!pdfData) { setAttachments([]); return; }
    let cancelled = false;
    setLoading(true);
    readAttachments(pdfData).then((atts) => {
      if (!cancelled) setAttachments(atts);
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [pdfData]);

  const handleAddFile = useCallback(async (e) => {
    const file = e.target.files?.[0];
    if (!file || !pdfData) return;
    try {
      const newData = await addAttachmentToPdf(pdfData, file);
      onPdfDataChange(new Uint8Array(newData));
    } catch (err) {
      console.error("Failed to add attachment:", err);
    }
    e.target.value = "";
  }, [pdfData, onPdfDataChange]);

  const handleRemove = useCallback(async (attachment) => {
    if (!pdfData) return;
    try {
      const newData = await removeAttachmentFromPdf(pdfData, attachment.index);
      onPdfDataChange(new Uint8Array(newData));
    } catch (err) {
      console.error("Failed to remove attachment:", err);
    }
  }, [pdfData, onPdfDataChange]);

  if (!isOpen) {
    return (
      <button
        onClick={onToggle}
        className="absolute right-4 z-20 flex items-center gap-1.5 rounded-lg theme-surface-2 px-3 py-2 text-xs theme-text shadow-lg theme-hover"
        style={{ bottom: 212 }}
      >
        <Paperclip className="h-3.5 w-3.5" /> Attachments ({attachments.length})
      </button>
    );
  }

  return (
    <aside className="flex w-60 shrink-0 flex-col border-l theme-border theme-surface">
      <div className="flex items-center justify-between border-b theme-border px-3 py-2">
        <span className="text-[11px] font-medium uppercase tracking-wider theme-text-muted">
          Attachments
        </span>
        <button onClick={onToggle} className="theme-text-muted hover:theme-text">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        onChange={handleAddFile}
        className="hidden"
      />

      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {loading && (
          <p className="px-2 py-4 text-[11px] theme-text-muted">Loading attachments...</p>
        )}
        {!loading && attachments.length === 0 && (
          <div className="px-2 py-4 text-center">
            <Paperclip className="mx-auto h-6 w-6 theme-text-muted opacity-40" />
            <p className="mt-1 text-[11px] theme-text-muted">No embedded files.</p>
          </div>
        )}
        {!loading && attachments.map((att) => {
          const IconComp = getFileIcon(att.filename);
          return (
            <div key={att.id} className="group rounded-lg border theme-border theme-surface-2 p-2">
              <div className="flex items-start gap-2">
                <IconComp className="h-4 w-4 shrink-0 theme-text-muted mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs theme-text truncate" title={att.filename}>{att.filename}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[9px] theme-text-muted">{formatFileSize(att.size)}</span>
                    <span className="text-[9px] theme-text-muted">{att.filename.split(".").pop()?.toUpperCase()}</span>
                  </div>
                </div>
              </div>
              <div className="mt-1.5 flex gap-1 justify-end">
                {att.data && (
                  <button
                    onClick={() => downloadAttachment(att)}
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] theme-text-muted hover:text-blue-400 hover:bg-blue-600/10"
                    title="Download"
                  >
                    <Download className="h-2.5 w-2.5" /> Download
                  </button>
                )}
                <button
                  onClick={() => handleRemove(att)}
                  className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] theme-text-muted hover:text-red-400 hover:bg-red-600/10"
                  title="Remove"
                >
                  <Trash2 className="h-2.5 w-2.5" /> Remove
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t theme-border p-2">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full items-center justify-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
        >
          <Plus className="h-3 w-3" /> Add Attachment
        </button>
      </div>
    </aside>
  );
}
