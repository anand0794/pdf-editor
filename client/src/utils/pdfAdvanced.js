import { PDFDocument, rgb, StandardFonts, degrees } from "pdf-lib";

export async function addHeaderFooter(pdfData, opts) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const total = pdfDoc.getPageCount();
  const size = opts.fontSize || 10;
  const color = rgb(0.3, 0.3, 0.3);

  for (let i = 0; i < total; i++) {
    const page = pdfDoc.getPage(i);
    const { width, height } = page.getSize();
    const replace = (t) => t.replace("{page}", String(i + 1)).replace("{total}", String(total)).replace("{date}", new Date().toLocaleDateString());

    const margin = 40;
    // Header
    if (opts.headerLeft) page.drawText(replace(opts.headerLeft), { x: margin, y: height - 25, size, font, color });
    if (opts.headerCenter) { const tw = font.widthOfTextAtSize(replace(opts.headerCenter), size); page.drawText(replace(opts.headerCenter), { x: width / 2 - tw / 2, y: height - 25, size, font, color }); }
    if (opts.headerRight) { const tw = font.widthOfTextAtSize(replace(opts.headerRight), size); page.drawText(replace(opts.headerRight), { x: width - margin - tw, y: height - 25, size, font, color }); }
    // Footer
    if (opts.footerLeft) page.drawText(replace(opts.footerLeft), { x: margin, y: 15, size, font, color });
    if (opts.footerCenter) { const tw = font.widthOfTextAtSize(replace(opts.footerCenter), size); page.drawText(replace(opts.footerCenter), { x: width / 2 - tw / 2, y: 15, size, font, color }); }
    if (opts.footerRight) { const tw = font.widthOfTextAtSize(replace(opts.footerRight), size); page.drawText(replace(opts.footerRight), { x: width - margin - tw, y: 15, size, font, color }); }
  }
  return pdfDoc.save();
}

export async function cropPage(pdfData, pageIndex, cropBox) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const page = pdfDoc.getPage(pageIndex);
  const { height } = page.getSize();
  page.setCropBox(cropBox.x, height - cropBox.y - cropBox.height, cropBox.width, cropBox.height);
  return pdfDoc.save();
}

export async function addStampToPage(pdfData, pageIndex, stamp) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const page = pdfDoc.getPage(pageIndex);
  const { width, height } = page.getSize();
  const size = 36;
  const text = stamp.label;
  const tw = font.widthOfTextAtSize(text, size);
  const hexToRgb = (hex) => {
    const h = hex.replace("#", "");
    return rgb(parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255);
  };
  page.drawText(text, {
    x: width / 2 - tw / 2,
    y: height / 2,
    size,
    font,
    color: hexToRgb(stamp.color),
    opacity: 0.6,
    rotate: degrees(-25),
  });

  const borderW = tw + 20, borderH = size + 16;
  page.drawRectangle({
    x: width / 2 - borderW / 2,
    y: height / 2 - 10,
    width: borderW,
    height: borderH,
    borderColor: hexToRgb(stamp.color),
    borderWidth: 3,
    opacity: 0.6,
    rotate: degrees(-25),
  });

  return pdfDoc.save();
}

export async function comparePdfs(pdf1Data, pdf2Data) {
  const doc1 = await PDFDocument.load(pdf1Data);
  const doc2 = await PDFDocument.load(pdf2Data);
  return {
    doc1Pages: doc1.getPageCount(),
    doc2Pages: doc2.getPageCount(),
    doc1Size: pdf1Data.length,
    doc2Size: pdf2Data.length,
    pageDiff: doc1.getPageCount() - doc2.getPageCount(),
    sizeDiff: pdf1Data.length - pdf2Data.length,
  };
}

export async function addPageNumbers(pdfData, options) {
  const { position = "bottom-center", fontSize = 10, startNumber = 1, prefix = "", format = "1" } = options;
  const pdfDoc = await PDFDocument.load(pdfData);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const total = pdfDoc.getPageCount();
  const color = rgb(0.2, 0.2, 0.2);
  const margin = 40;

  for (let i = 0; i < total; i++) {
    const page = pdfDoc.getPage(i);
    const { width, height } = page.getSize();
    const pageNum = startNumber + i;

    // Format the number text
    let text;
    switch (format) {
      case "01":
        text = `${prefix}${String(pageNum).padStart(2, "0")}`;
        break;
      case "001":
        text = `${prefix}${String(pageNum).padStart(3, "0")}`;
        break;
      case "page-of":
        text = `${prefix}Page ${pageNum} of ${total}`;
        break;
      default:
        text = `${prefix}${pageNum}`;
    }

    const textWidth = font.widthOfTextAtSize(text, fontSize);

    // Calculate x position
    let x;
    if (position.endsWith("left")) {
      x = margin;
    } else if (position.endsWith("right")) {
      x = width - margin - textWidth;
    } else {
      x = width / 2 - textWidth / 2;
    }

    // Calculate y position
    let y;
    if (position.startsWith("top")) {
      y = height - 25;
    } else {
      y = 15;
    }

    page.drawText(text, { x, y, size: fontSize, font, color });
  }

  return pdfDoc.save();
}
