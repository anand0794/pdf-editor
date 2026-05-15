import { useState } from "react";
import { X, Crop } from "lucide-react";

export default function CropDialog({ isOpen, onClose, onApply, currentPage, totalPages }) {
  const [margins, setMargins] = useState({ top: 0, right: 0, bottom: 0, left: 0 });
  const [applyToAll, setApplyToAll] = useState(false);

  if (!isOpen) return null;

  const updateMargin = (side, value) => {
    const num = Math.max(0, Math.min(200, Number(value) || 0));
    setMargins((prev) => ({ ...prev, [side]: num }));
  };

  const handleApply = () => {
    onApply({ ...margins, applyToAll });
    onClose();
  };

  const previewSize = 160;
  const maxMargin = 200;
  const scale = previewSize / (maxMargin * 2 + previewSize);
  const previewBox = {
    top: (margins.top / maxMargin) * (previewSize / 2),
    right: (margins.right / maxMargin) * (previewSize / 2),
    bottom: (margins.bottom / maxMargin) * (previewSize / 2),
    left: (margins.left / maxMargin) * (previewSize / 2),
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-96 rounded-xl border theme-border-strong theme-surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold theme-text flex items-center gap-2">
            <Crop className="h-4 w-4" />
            Crop Pages
          </h3>
          <button onClick={onClose} className="theme-text-muted hover:theme-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Preview */}
        <div className="flex justify-center mb-4">
          <div
            className="relative border-2 border-dashed theme-border-strong"
            style={{ width: previewSize, height: previewSize }}
          >
            <div
              className="absolute bg-blue-500/20 border border-blue-500"
              style={{
                top: previewBox.top,
                right: previewBox.right,
                bottom: previewBox.bottom,
                left: previewBox.left,
              }}
            />
            <span className="absolute inset-0 flex items-center justify-center text-[10px] theme-text-muted">
              Page {currentPage}
            </span>
          </div>
        </div>

        {/* Margin Inputs */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          {["top", "right", "bottom", "left"].map((side) => (
            <div key={side} className="space-y-1">
              <label className="text-[11px] theme-text-2 capitalize">{side} (pt)</label>
              <input
                type="number"
                min="0"
                max="200"
                value={margins[side]}
                onChange={(e) => updateMargin(side, e.target.value)}
                className="w-full rounded border theme-border theme-surface-2 px-2 py-1 text-xs theme-text"
              />
            </div>
          ))}
        </div>

        {/* Apply to all toggle */}
        <div className="mb-4 flex items-center gap-2">
          <input
            type="checkbox"
            id="crop-apply-all"
            checked={applyToAll}
            onChange={(e) => setApplyToAll(e.target.checked)}
            className="rounded border theme-border"
          />
          <label htmlFor="crop-apply-all" className="text-xs theme-text-2">
            Apply to all pages ({totalPages})
          </label>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 rounded border theme-border py-2 text-xs font-medium theme-text-2 hover:theme-surface-2"
          >
            Cancel
          </button>
          <button
            onClick={handleApply}
            className="flex-1 rounded bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500"
          >
            Apply Crop
          </button>
        </div>
      </div>
    </div>
  );
}
