import fs from "fs/promises";
import path from "path";
import { PDFDocument } from "pdf-lib";

const UPLOADS = "uploads";

function safeFilePath(fileId) {
  const sanitized = path.basename(fileId);
  return path.join(UPLOADS, sanitized);
}

async function readPdf(filePath) {
  try {
    return await fs.readFile(filePath);
  } catch (err) {
    if (err.code === "ENOENT") return null;
    throw err;
  }
}

export function uploadPdf(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: "No PDF uploaded" });
  }
  res.json({
    id: req.file.filename,
    originalName: req.file.originalname,
    size: req.file.size,
  });
}

export async function reorderPages(req, res) {
  const { fileId, pageOrder } = req.body;
  if (!fileId || !Array.isArray(pageOrder)) {
    return res.status(400).json({ error: "fileId and pageOrder are required" });
  }

  const filePath = safeFilePath(fileId);
  const existingBytes = await readPdf(filePath);
  if (!existingBytes) {
    return res.status(404).json({ error: "File not found" });
  }

  const srcDoc = await PDFDocument.load(existingBytes);
  const pageCount = srcDoc.getPageCount();

  for (const idx of pageOrder) {
    if (typeof idx !== "number" || idx < 0 || idx >= pageCount) {
      return res.status(400).json({ error: `Invalid page index: ${idx}` });
    }
  }

  const newDoc = await PDFDocument.create();
  for (const pageIndex of pageOrder) {
    const [copied] = await newDoc.copyPages(srcDoc, [pageIndex]);
    newDoc.addPage(copied);
  }

  const newBytes = await newDoc.save();
  await fs.writeFile(filePath, newBytes);

  res.json({ success: true, pages: newDoc.getPageCount() });
}

export async function deletePageHandler(req, res) {
  const { fileId, pageIndex } = req.body;
  if (!fileId || typeof pageIndex !== "number") {
    return res.status(400).json({ error: "fileId and pageIndex are required" });
  }

  const filePath = safeFilePath(fileId);
  const existingBytes = await readPdf(filePath);
  if (!existingBytes) {
    return res.status(404).json({ error: "File not found" });
  }

  const pdfDoc = await PDFDocument.load(existingBytes);

  if (pdfDoc.getPageCount() <= 1) {
    return res.status(400).json({ error: "Cannot delete the only page" });
  }
  if (pageIndex < 0 || pageIndex >= pdfDoc.getPageCount()) {
    return res.status(400).json({ error: "pageIndex out of range" });
  }

  pdfDoc.removePage(pageIndex);
  const newBytes = await pdfDoc.save();
  await fs.writeFile(filePath, newBytes);

  res.json({ success: true, pages: pdfDoc.getPageCount() });
}
