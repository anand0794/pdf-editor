import { PDFDocument, rgb, StandardFonts, degrees } from "pdf-lib";

function parseColor(str) {
  if (!str || str === "transparent") return undefined;
  const rgbaMatch = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (rgbaMatch) return rgb(+rgbaMatch[1] / 255, +rgbaMatch[2] / 255, +rgbaMatch[3] / 255);
  const hex = str.replace("#", "");
  if (hex.length !== 6) return rgb(0, 0, 0);
  return rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
}

function parseOpacity(str) {
  if (!str) return 1;
  const m = str.match(/rgba?\(\d+,\s*\d+,\s*\d+,\s*([\d.]+)/);
  return m ? parseFloat(m[1]) : 1;
}

export async function burnAnnotations(pdfData, annotationsStore) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const imageCache = new Map();
  for (const [pageNumStr, canvasJSON] of Object.entries(annotationsStore)) {
    if (!canvasJSON?.objects?.length) continue;
    const pageIndex = parseInt(pageNumStr) - 1;
    if (pageIndex < 0 || pageIndex >= pdfDoc.getPageCount()) continue;
    const page = pdfDoc.getPage(pageIndex);
    const { height: pageH } = page.getSize();
    for (const obj of canvasJSON.objects) {
      const sx = obj.scaleX ?? 1, sy = obj.scaleY ?? 1;
      const type = (obj.type || "").toLowerCase().replace("-", "");
      switch (type) {
        case "itext": case "text": {
          const size = (obj.fontSize || 16) * sy;
          const color = parseColor(obj.fill || "#000000");
          (obj.text || "").split("\n").forEach((line, i) => {
            if (!line) return;
            page.drawText(line, { x: obj.left, y: pageH - obj.top - size * (i + 1), size, font, color });
          });
          break;
        }
        case "rect": {
          const w = (obj.width || 0) * sx, h = (obj.height || 0) * sy;
          const opts = { x: obj.left, y: pageH - obj.top - h, width: w, height: h };
          if (obj.stroke && obj.stroke !== "transparent") { opts.borderColor = parseColor(obj.stroke); opts.borderWidth = obj.strokeWidth || 1; }
          if (obj.fill && obj.fill !== "transparent") { opts.color = parseColor(obj.fill); opts.opacity = parseOpacity(obj.fill); }
          page.drawRectangle(opts);
          break;
        }
        case "circle": {
          const r = obj.radius || 0;
          const opts = { x: obj.left + r * sx, y: pageH - obj.top - r * sy, xScale: r * sx, yScale: r * sy };
          if (obj.stroke && obj.stroke !== "transparent") { opts.borderColor = parseColor(obj.stroke); opts.borderWidth = obj.strokeWidth || 1; }
          if (obj.fill && obj.fill !== "transparent") { opts.color = parseColor(obj.fill); opts.opacity = parseOpacity(obj.fill); }
          page.drawEllipse(opts);
          break;
        }
        case "line": {
          const offsetX = obj.left - Math.min(obj.x1, obj.x2), offsetY = obj.top - Math.min(obj.y1, obj.y2);
          page.drawLine({ start: { x: obj.x1 + offsetX, y: pageH - (obj.y1 + offsetY) }, end: { x: obj.x2 + offsetX, y: pageH - (obj.y2 + offsetY) }, color: parseColor(obj.stroke || "#000000"), thickness: obj.strokeWidth || 1 });
          break;
        }
        case "path": {
          if (!obj.path) break;
          const d = obj.path.map((c) => c.join(" ")).join(" ");
          const opts = { x: obj.left ?? 0, y: pageH - (obj.top ?? 0) };
          if (obj.stroke && obj.stroke !== "transparent") { opts.borderColor = parseColor(obj.stroke); opts.borderWidth = obj.strokeWidth || 1; }
          if (obj.fill && obj.fill !== "transparent") { opts.color = parseColor(obj.fill); }
          try { page.drawSvgPath(d, opts); } catch {}
          break;
        }
        case "image": {
          if (!obj.src) break;
          try {
            let img = imageCache.get(obj.src);
            if (!img) {
              let buf;
              if (obj.src.startsWith("data:")) {
                buf = Uint8Array.from(atob(obj.src.split(",")[1]), (c) => c.charCodeAt(0));
              } else {
                buf = new Uint8Array(await (await fetch(obj.src)).arrayBuffer());
              }
              img = (obj.src.includes("png") || buf[0] === 0x89) ? await pdfDoc.embedPng(buf) : await pdfDoc.embedJpg(buf);
              imageCache.set(obj.src, img);
            }
            page.drawImage(img, { x: obj.left, y: pageH - obj.top - (obj.height || 100) * sy, width: (obj.width || 100) * sx, height: (obj.height || 100) * sy });
          } catch {}
          break;
        }
      }
    }
  }
  return pdfDoc.save();
}

export async function deletePage(d, i) { const p = await PDFDocument.load(d); if (p.getPageCount() <= 1) throw new Error("Cannot delete the only page"); p.removePage(i); return p.save(); }

export async function reorderPages(d, order) { const s = await PDFDocument.load(d); const n = await PDFDocument.create(); for (const i of order) { const [c] = await n.copyPages(s, [i]); n.addPage(c); } return n.save(); }

export async function rotatePage(d, i, a) { const p = await PDFDocument.load(d); const pg = p.getPage(i); pg.setRotation(degrees((pg.getRotation().angle + a) % 360)); return p.save(); }

export async function mergePdfs(arr) { const m = await PDFDocument.create(); for (const d of arr) { const s = await PDFDocument.load(d); const c = await m.copyPages(s, s.getPageIndices()); c.forEach((p) => m.addPage(p)); } return m.save(); }

export async function splitPdf(pdfData, fromPage, toPage) {
  const src = await PDFDocument.load(pdfData);
  const dest = await PDFDocument.create();
  for (let i = fromPage; i <= toPage && i < src.getPageCount(); i++) {
    const [copied] = await dest.copyPages(src, [i]);
    dest.addPage(copied);
  }
  return dest.save();
}

export async function addWatermark(pdfData, { text, imageData, opacity = 0.3, rotation = -45, position = "center", fontSize: fs = 48 }) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  let img = null;
  if (imageData) {
    const buf = Uint8Array.from(atob(imageData.split(",")[1]), (c) => c.charCodeAt(0));
    img = imageData.includes("png") ? await pdfDoc.embedPng(buf) : await pdfDoc.embedJpg(buf);
  }
  for (let i = 0; i < pdfDoc.getPageCount(); i++) {
    const page = pdfDoc.getPage(i);
    const { width, height } = page.getSize();
    if (img) {
      const scale = Math.min(width * 0.4 / img.width, height * 0.4 / img.height);
      page.drawImage(img, { x: width / 2 - img.width * scale / 2, y: height / 2 - img.height * scale / 2, width: img.width * scale, height: img.height * scale, opacity });
    } else if (text) {
      const tw = font.widthOfTextAtSize(text, fs);
      let x = width / 2 - tw / 2, y = height / 2;
      if (position === "top") y = height - 60;
      else if (position === "bottom") y = 40;
      page.drawText(text, { x, y, size: fs, font, color: rgb(0.5, 0.5, 0.5), opacity, rotate: degrees(rotation) });
    }
  }
  return pdfDoc.save();
}

export async function addSignature(pdfData, pageIndex, signatureImageData, rect) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const buf = Uint8Array.from(atob(signatureImageData.split(",")[1]), (c) => c.charCodeAt(0));
  const img = signatureImageData.includes("png") ? await pdfDoc.embedPng(buf) : await pdfDoc.embedJpg(buf);
  const page = pdfDoc.getPage(pageIndex);
  const { height: pageH } = page.getSize();
  page.drawImage(img, { x: rect.x, y: pageH - rect.y - rect.height, width: rect.width, height: rect.height });
  return pdfDoc.save();
}

export async function extractFormFields(pdfData) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const form = pdfDoc.getForm();
  return form.getFields().map((field) => {
    const type = field.constructor.name, name = field.getName();
    const r = { name, label: name, type: "text", value: "" };
    try {
      if (type === "PDFTextField") r.value = field.getText() || "";
      else if (type === "PDFCheckBox") { r.type = "checkbox"; r.value = field.isChecked(); }
      else if (type === "PDFDropdown") { r.type = "select"; r.options = field.getOptions(); r.value = (field.getSelected()[0]) || ""; }
      else if (type === "PDFRadioGroup") { r.type = "select"; r.options = field.getOptions(); r.value = field.getSelected() || ""; }
    } catch {} return r;
  });
}

export async function fillFormFields(pdfData, fieldValues) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const form = pdfDoc.getForm();
  for (const [name, value] of Object.entries(fieldValues)) {
    try {
      const f = form.getField(name), t = f.constructor.name;
      if (t === "PDFTextField") f.setText(String(value));
      else if (t === "PDFCheckBox") value ? f.check() : f.uncheck();
      else if (t === "PDFDropdown" || t === "PDFRadioGroup") f.select(String(value));
    } catch {}
  }
  form.flatten();
  return pdfDoc.save();
}

export async function compressPdf(pdfData) {
  const src = await PDFDocument.load(pdfData);
  const dest = await PDFDocument.create();
  const copied = await dest.copyPages(src, src.getPageIndices());
  copied.forEach((p) => dest.addPage(p));
  return dest.save({ useObjectStreams: true });
}

export async function redactArea(pdfData, pageIndex, rect) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const page = pdfDoc.getPage(pageIndex);
  const { height: pageH } = page.getSize();
  page.drawRectangle({ x: rect.x, y: pageH - rect.y - rect.height, width: rect.width, height: rect.height, color: rgb(0, 0, 0) });
  return pdfDoc.save();
}

export async function extractPages(pdfData, pageIndices) {
  const src = await PDFDocument.load(pdfData);
  const dest = await PDFDocument.create();
  for (const i of pageIndices) {
    if (i < 0 || i >= src.getPageCount()) continue;
    const [copied] = await dest.copyPages(src, [i]);
    dest.addPage(copied);
  }
  return dest.save();
}

export async function flattenPdf(pdfData, annotations) {
  // Burns annotations into the PDF permanently AND removes annotation layer
  // This is like burnAnnotations but also removes /Annots from each page
  const burnedData = await burnAnnotations(pdfData, annotations);
  const pdfDoc = await PDFDocument.load(burnedData);
  for (let i = 0; i < pdfDoc.getPageCount(); i++) {
    const page = pdfDoc.getPage(i);
    const pageDict = page.node;
    pageDict.delete("Annots");
  }
  return pdfDoc.save();
}

export function exportPageAsImage(canvasElement) {
  return canvasElement.toDataURL("image/png");
}

export async function cropPage(pdfData, pageIndex, margins, applyToAll) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const pageCount = pdfDoc.getPageCount();
  const indices = applyToAll ? Array.from({ length: pageCount }, (_, i) => i) : [pageIndex];
  for (const idx of indices) {
    if (idx < 0 || idx >= pageCount) continue;
    const page = pdfDoc.getPage(idx);
    const { width, height } = page.getSize();
    const newX = margins.left;
    const newY = margins.bottom;
    const newWidth = width - margins.left - margins.right;
    const newHeight = height - margins.top - margins.bottom;
    if (newWidth <= 0 || newHeight <= 0) continue;
    page.setCropBox(newX, newY, newWidth, newHeight);
    page.setMediaBox(newX, newY, newWidth, newHeight);
  }
  return pdfDoc.save();
}

export async function insertBlankPage(pdfData, afterIndex) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const refPage = pdfDoc.getPage(Math.min(afterIndex, pdfDoc.getPageCount() - 1));
  const { width, height } = refPage.getSize();
  const page = pdfDoc.insertPage(afterIndex + 1, [width, height]);
  return pdfDoc.save();
}

export async function addFormField(pdfData, pageIndex, field) {
  // field = { type: 'text'|'checkbox'|'dropdown', name, x, y, width, height, options, defaultValue }
  // Use pdf-lib to add the appropriate form field widget
  const pdfDoc = await PDFDocument.load(pdfData);
  const form = pdfDoc.getForm();
  const page = pdfDoc.getPage(pageIndex);
  const { height: pageH } = page.getSize();

  // Convert from top-left origin (screen) to bottom-left origin (PDF)
  const pdfX = field.x;
  const pdfY = pageH - field.y - field.height;

  switch (field.type) {
    case "text": {
      const textField = form.createTextField(field.name);
      if (field.defaultValue) {
        textField.setText(field.defaultValue);
      }
      textField.addToPage(page, {
        x: pdfX,
        y: pdfY,
        width: field.width || 200,
        height: field.height || 30,
      });
      break;
    }
    case "checkbox": {
      const checkBox = form.createCheckBox(field.name);
      if (field.defaultValue === true || field.defaultValue === "true") {
        checkBox.check();
      }
      checkBox.addToPage(page, {
        x: pdfX,
        y: pdfY,
        width: field.width || 20,
        height: field.height || 20,
      });
      break;
    }
    case "dropdown": {
      const dropdown = form.createDropdown(field.name);
      if (field.options && field.options.length > 0) {
        dropdown.addOptions(field.options);
        if (field.defaultValue && field.options.includes(field.defaultValue)) {
          dropdown.select(field.defaultValue);
        }
      }
      dropdown.addToPage(page, {
        x: pdfX,
        y: pdfY,
        width: field.width || 200,
        height: field.height || 30,
      });
      break;
    }
  }

  return pdfDoc.save();
}

export async function getFormData(pdfData) {
  // Returns array of { name, type, value } for all form fields
  const pdfDoc = await PDFDocument.load(pdfData);
  const form = pdfDoc.getForm();
  const fields = form.getFields();

  return fields.map((field) => {
    const typeName = field.constructor.name;
    const name = field.getName();
    const result = { name, type: "text", value: "" };

    try {
      switch (typeName) {
        case "PDFTextField":
          result.type = "text";
          result.value = field.getText() || "";
          break;
        case "PDFCheckBox":
          result.type = "checkbox";
          result.value = field.isChecked();
          break;
        case "PDFDropdown":
          result.type = "dropdown";
          result.value = (field.getSelected() || [])[0] || "";
          break;
        case "PDFRadioGroup":
          result.type = "radio";
          result.value = field.getSelected() || "";
          break;
        case "PDFOptionList":
          result.type = "list";
          result.value = (field.getSelected() || []).join(", ");
          break;
        default:
          result.type = typeName.replace("PDF", "").replace("Field", "").toLowerCase();
          break;
      }
    } catch {
      // Field may not have a value set
    }

    return result;
  });
}

export async function extractImages(pdfData) {
  // Returns array of { name, bytes, mimeType, width, height }
  // Iterate pages, get Resources > XObject, filter Image subtypes
  // Read raw stream data, determine mime from filter (DCTDecode=jpeg, etc)
  const pdfDoc = await PDFDocument.load(pdfData);
  const { PDFName, PDFDict, PDFStream, PDFArray, PDFRawStream } = await import("pdf-lib");
  const images = [];
  let imageCount = 0;

  for (let pageIdx = 0; pageIdx < pdfDoc.getPageCount(); pageIdx++) {
    const page = pdfDoc.getPage(pageIdx);
    const resources = page.node.get(PDFName.of("Resources"));
    if (!resources) continue;

    const context = pdfDoc.context;
    const resourceDict = context.lookup(resources);
    if (!(resourceDict instanceof PDFDict)) continue;

    const xObjectRef = resourceDict.get(PDFName.of("XObject"));
    if (!xObjectRef) continue;

    const xObjectDict = context.lookup(xObjectRef);
    if (!(xObjectDict instanceof PDFDict)) continue;

    const entries = xObjectDict.entries();
    for (const [nameObj, valueRef] of entries) {
      const xObj = context.lookup(valueRef);
      if (!xObj) continue;

      // Check if it's a stream with Image subtype
      let dict = null;
      let streamData = null;

      if (xObj instanceof PDFRawStream) {
        dict = xObj.dict;
        streamData = xObj.contents;
      } else if (xObj instanceof PDFStream) {
        dict = xObj.dict;
        streamData = xObj.contents;
      } else if (xObj instanceof PDFDict) {
        continue;
      } else {
        continue;
      }

      if (!dict) continue;

      const subtype = dict.get(PDFName.of("Subtype"));
      if (!subtype || subtype.toString() !== "/Image") continue;

      // Get dimensions
      const widthObj = dict.get(PDFName.of("Width"));
      const heightObj = dict.get(PDFName.of("Height"));
      const imgWidth = widthObj ? (typeof widthObj.numberValue === "number" ? widthObj.numberValue : parseInt(widthObj.toString())) : 0;
      const imgHeight = heightObj ? (typeof heightObj.numberValue === "number" ? heightObj.numberValue : parseInt(heightObj.toString())) : 0;

      // Determine mime type from filter
      const filter = dict.get(PDFName.of("Filter"));
      let mimeType = "image/png";
      let filterStr = "";

      if (filter) {
        if (filter instanceof PDFArray) {
          filterStr = filter.get(0)?.toString() || "";
        } else {
          filterStr = filter.toString();
        }
      }

      if (filterStr.includes("DCTDecode")) {
        mimeType = "image/jpeg";
      } else if (filterStr.includes("JPXDecode")) {
        mimeType = "image/jp2";
      }

      // Get raw bytes
      let bytes = null;
      if (streamData instanceof Uint8Array) {
        bytes = streamData;
      } else if (streamData && typeof streamData === "object" && streamData.buffer) {
        bytes = new Uint8Array(streamData.buffer);
      } else if (typeof streamData === "string") {
        bytes = new TextEncoder().encode(streamData);
      }

      if (!bytes || bytes.length === 0) continue;

      // For DCTDecode (JPEG) the raw stream is already a valid JPEG
      // For other filters, check magic bytes to determine actual format
      imageCount++;
      const name = `page${pageIdx + 1}_image${imageCount}`;

      if (mimeType === "image/jpeg") {
        images.push({ name, bytes, mimeType, width: imgWidth, height: imgHeight });
      } else {
        // Check magic bytes for actual format detection
        if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
          mimeType = "image/png";
        } else if (bytes[0] === 0xFF && bytes[1] === 0xD8) {
          mimeType = "image/jpeg";
        }
        images.push({ name, bytes, mimeType, width: imgWidth, height: imgHeight });
      }
    }
  }

  return images;
}

export async function createFromTemplate(templateId, pageSize) {
  // Creates a new PDF with the template content drawn using pdf-lib
  // pageSize: "A4" = [595.28, 841.89], "Letter" = [612, 792]
  // Returns Uint8Array of the new PDF
  const sizes = {
    A4: [595.28, 841.89],
    Letter: [612, 792],
  };
  const [pageW, pageH] = sizes[pageSize] || sizes.A4;

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const page = pdfDoc.addPage([pageW, pageH]);

  const margin = 50;
  const gray = rgb(0.75, 0.75, 0.75);
  const lightGray = rgb(0.85, 0.85, 0.85);
  const darkGray = rgb(0.3, 0.3, 0.3);
  const black = rgb(0, 0, 0);

  switch (templateId) {
    case "blank":
      // Just a blank white page - nothing to draw
      break;

    case "lined": {
      const lineSpacing = 24;
      let y = pageH - margin;
      while (y > margin) {
        page.drawLine({
          start: { x: margin, y },
          end: { x: pageW - margin, y },
          thickness: 0.5,
          color: lightGray,
        });
        y -= lineSpacing;
      }
      break;
    }

    case "grid": {
      const gridSpacing = 20;
      // Vertical lines
      for (let x = margin; x <= pageW - margin; x += gridSpacing) {
        page.drawLine({
          start: { x, y: margin },
          end: { x, y: pageH - margin },
          thickness: 0.3,
          color: lightGray,
        });
      }
      // Horizontal lines
      for (let y = margin; y <= pageH - margin; y += gridSpacing) {
        page.drawLine({
          start: { x: margin, y },
          end: { x: pageW - margin, y },
          thickness: 0.3,
          color: lightGray,
        });
      }
      break;
    }

    case "dotted": {
      const dotSpacing = 20;
      for (let x = margin; x <= pageW - margin; x += dotSpacing) {
        for (let y = margin; y <= pageH - margin; y += dotSpacing) {
          page.drawCircle({
            x,
            y,
            size: 1,
            color: gray,
          });
        }
      }
      break;
    }

    case "letterhead": {
      // Company name at top
      page.drawText("COMPANY NAME", {
        x: margin,
        y: pageH - margin,
        size: 20,
        font: fontBold,
        color: darkGray,
      });
      // Line separator below header
      page.drawLine({
        start: { x: margin, y: pageH - margin - 30 },
        end: { x: pageW - margin, y: pageH - margin - 30 },
        thickness: 1,
        color: darkGray,
      });
      // Address line
      page.drawText("123 Business Street, City, State 12345 | (555) 123-4567 | info@company.com", {
        x: margin,
        y: pageH - margin - 50,
        size: 8,
        font,
        color: gray,
      });
      // Footer area
      page.drawLine({
        start: { x: margin, y: margin + 40 },
        end: { x: pageW - margin, y: margin + 40 },
        thickness: 0.5,
        color: lightGray,
      });
      page.drawText("Page 1", {
        x: pageW / 2 - 15,
        y: margin + 20,
        size: 8,
        font,
        color: gray,
      });
      break;
    }

    case "invoice": {
      // Header
      page.drawText("INVOICE", {
        x: margin,
        y: pageH - margin,
        size: 28,
        font: fontBold,
        color: darkGray,
      });
      // Invoice details area
      page.drawText("Invoice #: _______________", {
        x: pageW - margin - 180,
        y: pageH - margin,
        size: 10,
        font,
        color: black,
      });
      page.drawText("Date: _______________", {
        x: pageW - margin - 180,
        y: pageH - margin - 18,
        size: 10,
        font,
        color: black,
      });
      page.drawText("Due Date: _______________", {
        x: pageW - margin - 180,
        y: pageH - margin - 36,
        size: 10,
        font,
        color: black,
      });

      // Bill To section
      page.drawText("Bill To:", {
        x: margin,
        y: pageH - margin - 80,
        size: 10,
        font: fontBold,
        color: black,
      });
      page.drawLine({
        start: { x: margin, y: pageH - margin - 95 },
        end: { x: margin + 200, y: pageH - margin - 95 },
        thickness: 0.5,
        color: lightGray,
      });

      // Table header
      const tableTop = pageH - margin - 140;
      const colWidths = [200, 60, 80, 80];
      const colHeaders = ["Item", "Qty", "Price", "Total"];
      const colStarts = [margin];
      for (let i = 1; i < colWidths.length; i++) {
        colStarts.push(colStarts[i - 1] + colWidths[i - 1]);
      }

      // Header background
      page.drawRectangle({
        x: margin,
        y: tableTop - 5,
        width: pageW - margin * 2,
        height: 20,
        color: rgb(0.93, 0.93, 0.93),
      });

      // Column headers
      colHeaders.forEach((header, i) => {
        page.drawText(header, {
          x: colStarts[i] + 5,
          y: tableTop,
          size: 10,
          font: fontBold,
          color: black,
        });
      });

      // Table rows
      for (let row = 0; row < 10; row++) {
        const rowY = tableTop - 25 - row * 22;
        page.drawLine({
          start: { x: margin, y: rowY },
          end: { x: pageW - margin, y: rowY },
          thickness: 0.3,
          color: lightGray,
        });
      }

      // Vertical column lines
      colStarts.forEach((x) => {
        page.drawLine({
          start: { x, y: tableTop + 15 },
          end: { x, y: tableTop - 220 },
          thickness: 0.3,
          color: lightGray,
        });
      });
      page.drawLine({
        start: { x: pageW - margin, y: tableTop + 15 },
        end: { x: pageW - margin, y: tableTop - 220 },
        thickness: 0.3,
        color: lightGray,
      });

      // Totals footer
      const totalsY = tableTop - 250;
      page.drawLine({
        start: { x: margin, y: totalsY },
        end: { x: pageW - margin, y: totalsY },
        thickness: 1,
        color: darkGray,
      });
      page.drawText("Subtotal:", { x: colStarts[2] + 5, y: totalsY - 20, size: 10, font, color: black });
      page.drawText("Tax:", { x: colStarts[2] + 5, y: totalsY - 40, size: 10, font, color: black });
      page.drawText("Total:", { x: colStarts[2] + 5, y: totalsY - 60, size: 12, font: fontBold, color: black });
      break;
    }

    case "meeting": {
      // Title
      page.drawText("Meeting Notes", {
        x: margin,
        y: pageH - margin,
        size: 20,
        font: fontBold,
        color: darkGray,
      });

      let y = pageH - margin - 40;

      // Date
      page.drawText("Date: ___________________________", {
        x: margin, y, size: 11, font, color: black,
      });
      y -= 25;

      // Attendees
      page.drawText("Attendees:", {
        x: margin, y, size: 11, font: fontBold, color: black,
      });
      y -= 18;
      for (let i = 0; i < 4; i++) {
        page.drawLine({
          start: { x: margin + 10, y },
          end: { x: pageW - margin, y },
          thickness: 0.3, color: lightGray,
        });
        y -= 18;
      }

      y -= 15;
      page.drawLine({
        start: { x: margin, y: y + 8 },
        end: { x: pageW - margin, y: y + 8 },
        thickness: 0.5, color: gray,
      });

      // Agenda
      page.drawText("Agenda:", {
        x: margin, y, size: 11, font: fontBold, color: black,
      });
      y -= 18;
      for (let i = 0; i < 5; i++) {
        page.drawText(`${i + 1}.`, { x: margin + 10, y, size: 10, font, color: gray });
        page.drawLine({
          start: { x: margin + 25, y: y - 2 },
          end: { x: pageW - margin, y: y - 2 },
          thickness: 0.3, color: lightGray,
        });
        y -= 20;
      }

      y -= 15;
      page.drawLine({
        start: { x: margin, y: y + 8 },
        end: { x: pageW - margin, y: y + 8 },
        thickness: 0.5, color: gray,
      });

      // Notes
      page.drawText("Notes:", {
        x: margin, y, size: 11, font: fontBold, color: black,
      });
      y -= 18;
      for (let i = 0; i < 10; i++) {
        page.drawLine({
          start: { x: margin + 10, y },
          end: { x: pageW - margin, y },
          thickness: 0.3, color: lightGray,
        });
        y -= 18;
      }

      y -= 15;
      page.drawLine({
        start: { x: margin, y: y + 8 },
        end: { x: pageW - margin, y: y + 8 },
        thickness: 0.5, color: gray,
      });

      // Action Items
      page.drawText("Action Items:", {
        x: margin, y, size: 11, font: fontBold, color: black,
      });
      y -= 18;
      for (let i = 0; i < 5; i++) {
        page.drawRectangle({
          x: margin + 10, y: y - 2, width: 8, height: 8,
          borderColor: gray, borderWidth: 0.5, color: rgb(1, 1, 1),
        });
        page.drawLine({
          start: { x: margin + 25, y: y - 2 },
          end: { x: pageW - margin, y: y - 2 },
          thickness: 0.3, color: lightGray,
        });
        y -= 20;
      }
      break;
    }

    case "cornell": {
      // Cornell Notes layout
      // Left column for cues (about 1/3 width), right for notes, bottom for summary
      const cueWidth = (pageW - margin * 2) * 0.3;
      const dividerX = margin + cueWidth;
      const summaryY = margin + 120;

      // Title
      page.drawText("Cornell Notes", {
        x: margin, y: pageH - margin, size: 16, font: fontBold, color: darkGray,
      });
      page.drawText("Topic: ___________________________", {
        x: margin, y: pageH - margin - 25, size: 10, font, color: black,
      });
      page.drawText("Date: ___________", {
        x: pageW - margin - 100, y: pageH - margin - 25, size: 10, font, color: black,
      });

      const contentTop = pageH - margin - 50;

      // Vertical divider between cues and notes
      page.drawLine({
        start: { x: dividerX, y: contentTop },
        end: { x: dividerX, y: summaryY },
        thickness: 1, color: gray,
      });

      // Horizontal divider for summary section
      page.drawLine({
        start: { x: margin, y: summaryY },
        end: { x: pageW - margin, y: summaryY },
        thickness: 1, color: gray,
      });

      // Top border of content area
      page.drawLine({
        start: { x: margin, y: contentTop },
        end: { x: pageW - margin, y: contentTop },
        thickness: 0.5, color: gray,
      });

      // Labels
      page.drawText("Cues / Questions", {
        x: margin + 5, y: contentTop + 5, size: 8, font, color: gray,
      });
      page.drawText("Notes", {
        x: dividerX + 10, y: contentTop + 5, size: 8, font, color: gray,
      });
      page.drawText("Summary", {
        x: margin + 5, y: summaryY - 15, size: 8, font: fontBold, color: gray,
      });

      // Lined guides in notes area
      let y = contentTop - 24;
      while (y > summaryY + 10) {
        page.drawLine({
          start: { x: dividerX + 5, y },
          end: { x: pageW - margin - 5, y },
          thickness: 0.2, color: lightGray,
        });
        y -= 22;
      }

      // Lined guides in summary area
      y = summaryY - 30;
      while (y > margin + 10) {
        page.drawLine({
          start: { x: margin + 5, y },
          end: { x: pageW - margin - 5, y },
          thickness: 0.2, color: lightGray,
        });
        y -= 22;
      }
      break;
    }

    default:
      break;
  }

  return pdfDoc.save();
}
