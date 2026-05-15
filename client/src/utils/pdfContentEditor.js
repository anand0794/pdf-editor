import { PDFDocument, PDFName, PDFArray, PDFRawStream, StandardFonts, rgb } from "pdf-lib";
import pako from "pako";

function hexToText(hex) {
  const bytes = [];
  for (let i = 0; i < hex.length; i += 2) bytes.push(parseInt(hex.substr(i, 2), 16));
  const uint8 = new Uint8Array(bytes);
  const utf8 = new TextDecoder("utf-8", { fatal: false }).decode(uint8);
  if (!utf8.includes("\0")) return utf8;
  if (bytes.length >= 2 && bytes.length % 2 === 0) {
    try { return new TextDecoder("utf-16be", { fatal: true }).decode(uint8); }
    catch {}
  }
  return utf8;
}

function textToHex(str) {
  return Array.from(new TextEncoder().encode(str))
    .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
    .join("");
}

function decompressStream(rawBytes) {
  try { return pako.inflate(rawBytes); }
  catch { return rawBytes; }
}

function compressStream(data) {
  return pako.deflate(data);
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function unescapePdfString(s) {
  return s.replace(/\\n/g, "\n").replace(/\\r/g, "\r").replace(/\\t/g, "\t")
    .replace(/\\b/g, "\b").replace(/\\f/g, "\f")
    .replace(/\\([()\\])/g, "$1")
    .replace(/\\(\d{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function extractTextFromBlock(blockContent) {
  const results = [];
  const hexAll = blockContent.matchAll(/<([0-9A-Fa-f]+)>/g);
  for (const m of hexAll) results.push(hexToText(m[1]));
  const parenAll = blockContent.matchAll(/\(([^)]*(?:\\.[^)]*)*)\)/g);
  for (const m of parenAll) results.push(unescapePdfString(m[1]));
  return results.join("");
}

function parseTextBlocks(contentStr) {
  const blocks = [];
  const btPattern = /(?:q\s[^\r\n]*[\r\n]+)?BT[\s\r\n]([\s\S]*?)ET[\s\r\n]?(?:Q[\s\r\n]?)?/g;
  let match;
  while ((match = btPattern.exec(contentStr)) !== null) {
    const blockContent = match[1];
    const fullMatch = match[0];
    const startIndex = match.index;

    let fontSize = 12, x = 0, y = 0, fontName = "";

    const lines = blockContent.split(/[\r\n]+/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const tfM = trimmed.match(/\/(\S+)\s+([\d.]+)\s+Tf/);
      if (tfM) { fontName = tfM[1]; fontSize = parseFloat(tfM[2]); }
      const tmM = trimmed.match(/([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+Tm/);
      if (tmM) { x = parseFloat(tmM[5]); y = parseFloat(tmM[6]); }
      const tdM = trimmed.match(/^([-\d.]+)\s+([-\d.]+)\s+Td$/);
      if (tdM) { x += parseFloat(tdM[1]); y += parseFloat(tdM[2]); }
    }

    const text = extractTextFromBlock(blockContent);
    if (text) {
      blocks.push({ text, x, y, fontSize, fontName, startIndex, length: fullMatch.length, fullMatch });
    }
  }
  return blocks;
}

function getContentString(pdfDoc, pageIndex) {
  const page = pdfDoc.getPage(pageIndex);
  const ctx = pdfDoc.context;
  const contentsRef = page.node.get(PDFName.of("Contents"));
  if (!contentsRef) return { contentStr: "", streams: [] };

  const contentsObj = ctx.lookup(contentsRef);
  const streams = [];

  const decode = (stream, ref) => {
    const raw = stream.getContents();
    const decoded = decompressStream(raw);
    const str = new TextDecoder("utf-8", { fatal: false }).decode(decoded);
    streams.push({ ref, stream, str });
    return str;
  };

  let contentStr = "";
  if (contentsObj instanceof PDFArray) {
    for (let i = 0; i < contentsObj.size(); i++) {
      const ref = contentsObj.get(i);
      const stream = ctx.lookup(ref);
      if (stream?.getContents) contentStr += decode(stream, ref);
    }
  } else if (contentsObj?.getContents) {
    contentStr = decode(contentsObj, contentsRef);
  }

  return { contentStr, streams, ctx };
}

function writeBack(streams, ctx, contentStr) {
  // If single stream, write it all back
  if (streams.length === 1) {
    const { ref, stream } = streams[0];
    const newBytes = new TextEncoder().encode(contentStr);
    const compressed = compressStream(newBytes);
    const dict = stream.dict.clone(ctx);
    dict.set(PDFName.of("Length"), ctx.obj(compressed.length));
    ctx.assign(ref, PDFRawStream.of(dict, compressed));
    return;
  }
  // Multiple streams: rewrite first stream with full content, empty the rest
  for (let i = 0; i < streams.length; i++) {
    const { ref, stream } = streams[i];
    const data = i === 0 ? contentStr : "";
    const newBytes = new TextEncoder().encode(data);
    const compressed = compressStream(newBytes);
    const dict = stream.dict.clone(ctx);
    dict.set(PDFName.of("Length"), ctx.obj(compressed.length));
    ctx.assign(ref, PDFRawStream.of(dict, compressed));
  }
}

export async function extractTextWithPositions(pdfData, pageIndex) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const { height: pageH } = pdfDoc.getPage(pageIndex).getSize();
  const { contentStr } = getContentString(pdfDoc, pageIndex);
  return parseTextBlocks(contentStr).map((b) => ({
    text: b.text, x: b.x, y: pageH - b.y, pdfY: b.y, fontSize: b.fontSize,
    width: b.text.length * b.fontSize * 0.5, height: b.fontSize * 1.2,
  }));
}

function normalize(s) {
  return s.replace(/\s+/g, " ").trim();
}

export async function deleteTextInContent(pdfData, pageIndex, targetText, coords) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const { contentStr, streams, ctx } = getContentString(pdfDoc, pageIndex);
  if (!contentStr) return pdfDoc.save();

  const blocks = parseTextBlocks(contentStr);
  let newContent = contentStr;
  let removed = false;
  const normTarget = normalize(targetText);

  for (let i = blocks.length - 1; i >= 0; i--) {
    const normBlock = normalize(blocks[i].text);
    if (normBlock === normTarget || normBlock.includes(normTarget)) {
      newContent = newContent.slice(0, blocks[i].startIndex) +
                   newContent.slice(blocks[i].startIndex + blocks[i].length);
      removed = true;
    }
  }

  if (!removed) {
    const targetHex = textToHex(targetText);
    newContent = newContent.replace(new RegExp("<" + escapeRegex(targetHex) + ">\\s*Tj", "gi"), "");
    newContent = newContent.replace(new RegExp("\\(" + escapeRegex(targetText) + "\\)\\s*Tj", "g"), "");
    newContent = newContent.replace(new RegExp("\\(" + escapeRegex(targetText) + "\\)", "g"), "()");
    newContent = newContent.replace(new RegExp("<" + escapeRegex(targetHex) + ">", "gi"), "<>");
  }

  if (newContent !== contentStr) {
    writeBack(streams, ctx, newContent);
    return pdfDoc.save();
  }

  if (coords) {
    const page = pdfDoc.getPage(pageIndex);
    page.drawRectangle({
      x: coords.x - 2,
      y: coords.y - 2,
      width: coords.width + 4,
      height: coords.height + 4,
      color: rgb(1, 1, 1),
    });
  }

  return pdfDoc.save();
}

const FONT_MAP = {
  "Bold": StandardFonts.HelveticaBold,
  "Italic": StandardFonts.HelveticaOblique,
  "BoldItalic": StandardFonts.HelveticaBoldOblique,
  "TimesRoman": StandardFonts.TimesRoman,
  "TimesBold": StandardFonts.TimesRomanBold,
  "TimesItalic": StandardFonts.TimesRomanItalic,
  "Courier": StandardFonts.Courier,
  "CourierBold": StandardFonts.CourierBold,
};

function pickStandardFont(fontName) {
  if (!fontName) return StandardFonts.Helvetica;
  const n = fontName.replace(/^[A-Z]{6}\+/, "").toLowerCase();
  if (n.includes("times")) {
    if (n.includes("bold") && n.includes("italic")) return StandardFonts.TimesRomanBoldItalic;
    if (n.includes("bold")) return StandardFonts.TimesRomanBold;
    if (n.includes("italic")) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  if (n.includes("courier") || n.includes("mono")) {
    if (n.includes("bold") && n.includes("oblique")) return StandardFonts.CourierBoldOblique;
    if (n.includes("bold")) return StandardFonts.CourierBold;
    if (n.includes("oblique")) return StandardFonts.CourierOblique;
    return StandardFonts.Courier;
  }
  if (n.includes("bold") && (n.includes("oblique") || n.includes("italic"))) return StandardFonts.HelveticaBoldOblique;
  if (n.includes("bold")) return StandardFonts.HelveticaBold;
  if (n.includes("oblique") || n.includes("italic")) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

export async function replaceTextInContent(pdfData, pageIndex, targetText, newText, coords) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const page = pdfDoc.getPage(pageIndex);

  const { contentStr, streams, ctx } = getContentString(pdfDoc, pageIndex);
  const blocks = parseTextBlocks(contentStr);
  const normTarget = normalize(targetText);

  let matched = null;
  for (const block of blocks) {
    if (normalize(block.text) === normTarget || normalize(block.text).includes(normTarget)) {
      matched = block;
      break;
    }
  }

  const stdFont = pickStandardFont(matched?.fontName);
  const font = await pdfDoc.embedFont(stdFont);

  if (matched) {
    let newContent = contentStr;
    newContent = newContent.slice(0, matched.startIndex) +
                 newContent.slice(matched.startIndex + matched.length);
    writeBack(streams, ctx, newContent);
  }

  const fs = matched?.fontSize || (coords ? Math.max(8, Math.round(coords.height * 0.75)) : 12);
  const drawX = coords ? coords.x : (matched?.x ?? 50);
  const drawY = coords ? coords.y : (matched?.y ?? 50);
  const coverW = coords ? coords.width : (matched ? matched.text.length * fs * 0.6 : 200);
  const coverH = coords ? coords.height : fs * 1.2;
  const textWidth = font.widthOfTextAtSize(newText, fs);

  page.drawRectangle({
    x: drawX - 2,
    y: drawY - 2,
    width: Math.max(textWidth, coverW) + 4,
    height: coverH + 4,
    color: rgb(1, 1, 1),
  });

  page.drawText(newText, {
    x: drawX,
    y: drawY,
    size: fs,
    font,
    color: rgb(0, 0, 0),
  });

  return pdfDoc.save();
}

export async function deletePageContent(pdfData, pageIndex) {
  const pdfDoc = await PDFDocument.load(pdfData);
  const { streams, ctx } = getContentString(pdfDoc, pageIndex);
  writeBack(streams, ctx, "");
  return pdfDoc.save();
}
