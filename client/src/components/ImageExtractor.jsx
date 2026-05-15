import { useState, useEffect, useCallback } from "react";
import { X, Image, Download, DownloadCloud, Loader2, ImageOff } from "lucide-react";
import { extractImages } from "../utils/pdfOperations";

export default function ImageExtractor({ isOpen, onClose, pdfData }) {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const scan = useCallback(async () => {
    if (!pdfData) return;
    setLoading(true);
    setError(null);
    setImages([]);
    try {
      const results = await extractImages(pdfData);
      setImages(results);
      if (results.length === 0) {
        setError("No embedded images found in this PDF.");
      }
    } catch (err) {
      console.error("Image extraction failed:", err);
      setError("Failed to extract images: " + err.message);
    } finally {
      setLoading(false);
    }
  }, [pdfData]);

  useEffect(() => {
    if (isOpen && pdfData) {
      scan();
    }
    if (!isOpen) {
      setImages([]);
      setError(null);
    }
  }, [isOpen, pdfData, scan]);

  const downloadImage = useCallback((img) => {
    const blob = new Blob([img.bytes], { type: img.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const ext = img.mimeType === "image/jpeg" ? "jpg" : "png";
    a.download = `${img.name}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  const downloadAll = useCallback(() => {
    images.forEach((img) => downloadImage(img));
  }, [images, downloadImage]);

  const createThumbnailUrl = useCallback((img) => {
    try {
      const blob = new Blob([img.bytes], { type: img.mimeType });
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }, []);

  if (!isOpen) return null;

  return (
    <div className="dialog-backdrop">
      <div className="dialog-card w-[520px] max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold theme-text flex items-center gap-2">
            <Image className="h-4 w-4" />
            Extract Images
          </h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading && (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin theme-text-muted mb-2" />
            <p className="text-xs theme-text-muted">Scanning PDF for images...</p>
          </div>
        )}

        {error && !loading && (
          <div className="flex flex-col items-center justify-center py-12">
            <ImageOff className="h-6 w-6 theme-text-muted mb-2" />
            <p className="text-xs theme-text-muted">{error}</p>
          </div>
        )}

        {!loading && images.length > 0 && (
          <>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs theme-text-2">
                {images.length} image{images.length !== 1 ? "s" : ""} found
              </span>
              <button
                onClick={downloadAll}
                className="flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
              >
                <DownloadCloud className="h-3 w-3" />
                Download All
              </button>
            </div>

            <div className="flex-1 overflow-y-auto -mx-1 px-1">
              <div className="grid grid-cols-3 gap-3">
                {images.map((img, idx) => (
                  <ImageThumbnail
                    key={idx}
                    img={img}
                    createUrl={createThumbnailUrl}
                    onDownload={() => downloadImage(img)}
                  />
                ))}
              </div>
            </div>
          </>
        )}

        <div className="mt-4 pt-3 border-t theme-border-strong">
          <button
            onClick={onClose}
            className="w-full rounded border theme-border py-2 text-xs font-medium theme-text-2 hover:theme-surface-2"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function ImageThumbnail({ img, createUrl, onDownload }) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    const u = createUrl(img);
    setUrl(u);
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [img, createUrl]);

  return (
    <div className="group relative rounded-lg border theme-border theme-surface-2 overflow-hidden">
      <div className="aspect-square flex items-center justify-center bg-black/5">
        {url ? (
          <img src={url} alt={img.name} className="max-w-full max-h-full object-contain" />
        ) : (
          <ImageOff className="h-5 w-5 theme-text-muted" />
        )}
      </div>
      <div className="p-1.5">
        <p className="text-[10px] theme-text-2 truncate" title={img.name}>{img.name}</p>
        <p className="text-[9px] theme-text-muted">
          {img.width}x{img.height} &middot; {img.mimeType.split("/")[1].toUpperCase()}
        </p>
      </div>
      <button
        onClick={onDownload}
        className="absolute top-1 right-1 rounded bg-black/60 p-1 text-white opacity-0 group-hover:opacity-100 transition-opacity"
        title="Download"
      >
        <Download className="h-3 w-3" />
      </button>
    </div>
  );
}
