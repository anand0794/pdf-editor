let worker = null;

async function getWorker() {
  if (!worker) {
    const { createWorker } = await import("tesseract.js");
    worker = await createWorker("eng");
  }
  return worker;
}

export async function runOcrOnCanvas(canvasElement, onProgress) {
  const w = await getWorker();
  const { data: { text } } = await w.recognize(canvasElement, {}, {
    progress: (p) => { if (onProgress) onProgress(p.progress); },
  });
  return text;
}
