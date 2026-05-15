import { useEffect, useRef, useState, forwardRef, useImperativeHandle } from "react";
import { Canvas, Rect, Circle, Line, Polygon, Group, IText, FabricImage, PencilBrush } from "fabric";
import { RotateCcw, RotateCw, FlipHorizontal, FlipVertical, Crop, Check, X } from "lucide-react";

function ImageEditBar({ canvas, selectedImage, onDone }) {
  const [opacity, setOpacity] = useState(100);
  const [cropMode, setCropMode] = useState(false);
  const [cropRect, setCropRect] = useState(null);

  useEffect(() => {
    if (selectedImage) {
      setOpacity(Math.round((selectedImage.opacity ?? 1) * 100));
    }
  }, [selectedImage]);

  if (!selectedImage || !canvas) return null;

  const bound = selectedImage.getBoundingRect();

  const handleRotateLeft = () => {
    const currentAngle = selectedImage.angle || 0;
    selectedImage.rotate(currentAngle - 90);
    canvas.renderAll();
  };

  const handleRotateRight = () => {
    const currentAngle = selectedImage.angle || 0;
    selectedImage.rotate(currentAngle + 90);
    canvas.renderAll();
  };

  const handleFlipH = () => {
    selectedImage.set("flipX", !selectedImage.flipX);
    canvas.renderAll();
  };

  const handleFlipV = () => {
    selectedImage.set("flipY", !selectedImage.flipY);
    canvas.renderAll();
  };

  const handleOpacityChange = (e) => {
    const val = parseInt(e.target.value, 10);
    setOpacity(val);
    selectedImage.set("opacity", val / 100);
    canvas.renderAll();
  };

  const handleCrop = () => {
    if (cropMode) {
      // Apply crop using clipPath
      const scaleX = selectedImage.scaleX || 1;
      const scaleY = selectedImage.scaleY || 1;
      const imgWidth = selectedImage.width * scaleX;
      const imgHeight = selectedImage.height * scaleY;

      // Create a clipPath rect proportional to the image
      const clipRect = new Rect({
        originX: "center",
        originY: "center",
        width: selectedImage.width * 0.8,
        height: selectedImage.height * 0.8,
        absolutePositioned: false,
      });
      selectedImage.clipPath = clipRect;
      canvas.renderAll();
      setCropMode(false);
    } else {
      setCropMode(true);
    }
  };

  const handleCancelCrop = () => {
    setCropMode(false);
    // Remove clipPath if in crop mode
    if (selectedImage.clipPath) {
      selectedImage.clipPath = null;
      canvas.renderAll();
    }
  };

  return (
    <div
      className="absolute flex items-center gap-1 rounded-lg border theme-border-strong theme-surface px-2 py-1.5 shadow-xl"
      style={{
        left: Math.max(0, bound.left),
        top: Math.max(0, bound.top - 44),
        zIndex: 70,
        pointerEvents: "auto",
      }}
    >
      {cropMode ? (
        <>
          <button
            onClick={handleCrop}
            className="flex items-center gap-1 rounded px-2 py-1 text-[10px] text-green-400 hover:bg-green-600/20"
            title="Apply crop"
          >
            <Check className="h-3.5 w-3.5" /> Apply
          </button>
          <button
            onClick={handleCancelCrop}
            className="flex items-center gap-1 rounded px-2 py-1 text-[10px] text-red-400 hover:bg-red-600/20"
            title="Cancel crop"
          >
            <X className="h-3.5 w-3.5" /> Cancel
          </button>
        </>
      ) : (
        <>
          <button
            onClick={handleCrop}
            className="rounded p-1 theme-text-muted hover:theme-text hover:bg-blue-600/20"
            title="Crop"
          >
            <Crop className="h-3.5 w-3.5" />
          </button>
          <div className="w-px h-4 theme-border mx-0.5" />
          <button
            onClick={handleRotateLeft}
            className="rounded p-1 theme-text-muted hover:theme-text hover:bg-blue-600/20"
            title="Rotate 90 Left"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={handleRotateRight}
            className="rounded p-1 theme-text-muted hover:theme-text hover:bg-blue-600/20"
            title="Rotate 90 Right"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <div className="w-px h-4 theme-border mx-0.5" />
          <button
            onClick={handleFlipH}
            className="rounded p-1 theme-text-muted hover:theme-text hover:bg-blue-600/20"
            title="Flip Horizontal"
          >
            <FlipHorizontal className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={handleFlipV}
            className="rounded p-1 theme-text-muted hover:theme-text hover:bg-blue-600/20"
            title="Flip Vertical"
          >
            <FlipVertical className="h-3.5 w-3.5" />
          </button>
          <div className="w-px h-4 theme-border mx-0.5" />
          <div className="flex items-center gap-1">
            <span className="text-[9px] theme-text-muted">Opacity:</span>
            <input
              type="range"
              min="0"
              max="100"
              value={opacity}
              onChange={handleOpacityChange}
              className="w-14 h-2"
            />
            <span className="text-[9px] theme-text-muted w-6">{opacity}%</span>
          </div>
        </>
      )}
    </div>
  );
}

const CanvasOverlay = forwardRef(function CanvasOverlay({
  pageNumber,
  zoom,
  activeTool,
  revision,
  annotationsRef,
  strokeColor,
  fillColor,
  fontSize,
  fontFamily,
  strokeWidth,
  bold,
  italic,
  underlineFmt,
  textAlign,
  lineHeight,
  onUndoRedo,
  pendingImage,
  onImagePlaced,
  sendAnnotationUpdate,
  collabEnabled,
}, ref) {
  const wrapperRef = useRef(null);
  const fabricRef = useRef(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const pageRef = useRef(pageNumber);
  const toolRef = useRef(activeTool);
  const strokeRef = useRef(strokeColor);
  const fillRef = useRef(fillColor);
  const fontSizeRef = useRef(fontSize);
  const fontFamilyRef = useRef(fontFamily);
  const strokeWidthRef = useRef(strokeWidth);
  const boldRef = useRef(bold);
  const italicRef = useRef(italic);
  const underlineRef = useRef(underlineFmt);
  const textAlignRef = useRef(textAlign);
  const lineHeightRef = useRef(lineHeight);
  const historyRef = useRef([]);
  const historyIndexRef = useRef(-1);
  const suppressHistory = useRef(false);

  toolRef.current = activeTool;
  strokeRef.current = strokeColor;
  fillRef.current = fillColor;
  fontSizeRef.current = fontSize;
  fontFamilyRef.current = fontFamily;
  strokeWidthRef.current = strokeWidth;
  boldRef.current = bold;
  italicRef.current = italic;
  underlineRef.current = underlineFmt;
  textAlignRef.current = textAlign;
  lineHeightRef.current = lineHeight;

  useImperativeHandle(ref, () => ({
    addWhiteout(rect) {
      const canvas = fabricRef.current;
      if (!canvas) return;
      const whiteout = new Rect({
        left: rect.x - 3,
        top: rect.y - 3,
        width: rect.width + 6,
        height: rect.height + 6,
        fill: "#ffffff",
        stroke: "#e5e7eb",
        strokeWidth: 0.5,
        selectable: true,
        evented: true,
      });
      canvas.add(whiteout);
      canvas.setActiveObject(whiteout);
      canvas.renderAll();
    },
    addTextReplacement(rect, originalText) {
      const canvas = fabricRef.current;
      if (!canvas) return;
      canvas.add(new Rect({
        left: rect.x - 2,
        top: rect.y - 2,
        width: rect.width + 4,
        height: rect.height + 4,
        fill: "#ffffff",
        stroke: "",
        strokeWidth: 0,
        selectable: true,
        evented: true,
      }));
      // Editable replacement text
      const text = new IText(originalText, {
        left: rect.x,
        top: rect.y,
        fontSize: Math.max(10, Math.round(rect.height * 0.75)),
        fill: "#000000",
        fontFamily: fontFamilyRef.current,
        editable: true,
      });
      canvas.add(text);
      canvas.setActiveObject(text);
      text.enterEditing();
      text.selectAll();
      canvas.renderAll();
    },
  }), []);

  function saveCanvas() {
    const canvas = fabricRef.current;
    if (!canvas || pageRef.current == null) return;
    try {
      const json = canvas.toJSON(["src"]);
      if (json.objects?.length > 0) {
        annotationsRef.current[pageRef.current] = json;
      } else {
        delete annotationsRef.current[pageRef.current];
      }
    } catch {}
  }

  function destroyCanvas() {
    if (fabricRef.current) {
      try { fabricRef.current.dispose(); } catch {}
      fabricRef.current = null;
    }
    const wrapper = wrapperRef.current;
    if (wrapper) wrapper.innerHTML = "";
  }

  function pushHistory(canvas) {
    if (suppressHistory.current) return;
    const json = JSON.stringify(canvas.toJSON(["src"]));
    const h = historyRef.current;
    const idx = historyIndexRef.current;
    historyRef.current = h.slice(0, idx + 1);
    historyRef.current.push(json);
    if (historyRef.current.length > 50) historyRef.current.shift();
    historyIndexRef.current = historyRef.current.length - 1;
  }

  function undo() {
    const canvas = fabricRef.current;
    if (!canvas || historyIndexRef.current <= 0) return;
    historyIndexRef.current--;
    restoreHistory(canvas);
  }

  function redo() {
    const canvas = fabricRef.current;
    if (!canvas || historyIndexRef.current >= historyRef.current.length - 1) return;
    historyIndexRef.current++;
    restoreHistory(canvas);
  }

  function restoreHistory(canvas) {
    const json = historyRef.current[historyIndexRef.current];
    if (!json) return;
    suppressHistory.current = true;
    canvas.loadFromJSON(JSON.parse(json)).then(() => {
      canvas.renderAll();
      suppressHistory.current = false;
      saveCanvas();
    });
  }

  useEffect(() => {
    if (onUndoRedo) onUndoRedo({
      undo, redo,
      canUndo: () => historyIndexRef.current > 0,
      canRedo: () => historyIndexRef.current < historyRef.current.length - 1,
      toggleLock: () => {
        const canvas = fabricRef.current;
        if (!canvas) return;
        const obj = canvas.getActiveObject();
        if (!obj) return;
        const locked = !obj.lockMovementX;
        obj.set({
          lockMovementX: locked, lockMovementY: locked,
          lockScalingX: locked, lockScalingY: locked,
          lockRotation: locked,
          hasControls: !locked,
          borderColor: locked ? "#ef4444" : "#1e90ff",
        });
        canvas.renderAll();
        saveCanvas();
      },
    });
  }, [pageNumber, revision]);

  function createCanvas() {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    destroyCanvas();

    const canvasEl = document.createElement("canvas");
    wrapper.appendChild(canvasEl);

    const parent = wrapper.closest(".relative");
    const pageEl = parent?.querySelector(".react-pdf__Page");
    const w = pageEl?.clientWidth || 600;
    const h = pageEl?.clientHeight || 800;

    const canvas = new Canvas(canvasEl, {
      selection: true,
      backgroundColor: "transparent",
      width: w,
      height: h,
    });

    fabricRef.current = canvas;
    pageRef.current = pageNumber;

    historyRef.current = [];
    historyIndexRef.current = -1;

    const saved = annotationsRef.current[pageNumber];
    if (saved) {
      suppressHistory.current = true;
      canvas.loadFromJSON(saved).then(() => {
        canvas.renderAll();
        suppressHistory.current = false;
        pushHistory(canvas);
      });
    } else {
      pushHistory(canvas);
    }

    let dragState = null;

    canvas.on("mouse:down", (opt) => {
      const tool = toolRef.current;
      if (tool === "select" || tool === "draw" || tool === "image" || tool === "textselect") return;

      if (tool === "hand") {
        dragState = { type: "pan", lastX: opt.e.clientX, lastY: opt.e.clientY };
        canvas.defaultCursor = "grabbing";
        canvas.upperCanvasEl.style.cursor = "grabbing";
        return;
      }

      if (opt.target) {
        if (tool === "eraser") {
          canvas.remove(opt.target);
          canvas.discardActiveObject();
          canvas.renderAll();
        }
        return;
      }

      const pointer = canvas.getScenePoint(opt.e);

      if (tool === "text") {
        const text = new IText("Type here", {
          left: pointer.x,
          top: pointer.y,
          fontSize: fontSizeRef.current,
          fill: strokeRef.current,
          fontFamily: fontFamilyRef.current,
          fontWeight: boldRef.current ? "bold" : "normal",
          fontStyle: italicRef.current ? "italic" : "normal",
          underline: underlineRef.current,
          textAlign: textAlignRef.current,
          lineHeight: lineHeightRef.current,
          editable: true,
        });
        canvas.add(text);
        canvas.setActiveObject(text);
        text.enterEditing();
        text.selectAll();
      } else if (tool === "rectangle") {
        const rect = new Rect({
          left: pointer.x, top: pointer.y,
          width: 0, height: 0,
          fill: fillRef.current, stroke: strokeRef.current,
          strokeWidth: strokeWidthRef.current,
        });
        canvas.add(rect);
        dragState = { type: "rect", obj: rect, startX: pointer.x, startY: pointer.y };
      } else if (tool === "circle") {
        const circ = new Circle({
          left: pointer.x, top: pointer.y, radius: 0,
          fill: fillRef.current, stroke: strokeRef.current,
          strokeWidth: strokeWidthRef.current,
        });
        canvas.add(circ);
        dragState = { type: "circle", obj: circ, startX: pointer.x, startY: pointer.y };
      } else if (tool === "line") {
        const line = new Line(
          [pointer.x, pointer.y, pointer.x, pointer.y],
          { stroke: strokeRef.current, strokeWidth: strokeWidthRef.current },
        );
        canvas.add(line);
        dragState = { type: "line", obj: line };
      } else if (tool === "arrow") {
        const line = new Line(
          [pointer.x, pointer.y, pointer.x, pointer.y],
          { stroke: strokeRef.current, strokeWidth: strokeWidthRef.current },
        );
        canvas.add(line);
        dragState = { type: "arrow", obj: line, startX: pointer.x, startY: pointer.y };
      } else if (tool === "redact") {
        const rect = new Rect({
          left: pointer.x, top: pointer.y,
          width: 0, height: 0,
          fill: "#000000", stroke: "", strokeWidth: 0,
          selectable: true, evented: true,
        });
        canvas.add(rect);
        dragState = { type: "redact", obj: rect, startX: pointer.x, startY: pointer.y };
      } else if (tool === "highlight") {
        const rect = new Rect({
          left: pointer.x, top: pointer.y,
          width: 0, height: 0,
          fill: "rgba(255,255,0,0.35)", stroke: "", strokeWidth: 0,
        });
        canvas.add(rect);
        dragState = { type: "highlight", obj: rect, startX: pointer.x, startY: pointer.y };
      } else if (tool === "underline") {
        const line = new Line(
          [pointer.x, pointer.y, pointer.x, pointer.y],
          { stroke: "#ef4444", strokeWidth: 2 },
        );
        canvas.add(line);
        dragState = { type: "line", obj: line };
      } else if (tool === "sticky") {
        const note = new IText("Note...", {
          left: pointer.x, top: pointer.y,
          fontSize: 12, fill: "#1a1a1a",
          fontFamily: fontFamilyRef.current,
          editable: true,
          backgroundColor: "rgba(250,204,21,0.9)",
          padding: 8, width: 140,
        });
        canvas.add(note);
        canvas.setActiveObject(note);
        note.enterEditing();
        note.selectAll();
      }
    });

    canvas.on("mouse:move", (opt) => {
      if (!dragState) return;
      const pointer = canvas.getScenePoint(opt.e);

      if (dragState.type === "pan") {
        const scroller = wrapper.closest(".overflow-auto");
        if (scroller) {
          scroller.scrollLeft -= opt.e.clientX - dragState.lastX;
          scroller.scrollTop -= opt.e.clientY - dragState.lastY;
        }
        dragState.lastX = opt.e.clientX;
        dragState.lastY = opt.e.clientY;
        return;
      }

      if (dragState.type === "rect" || dragState.type === "redact" || dragState.type === "highlight") {
        const { obj, startX, startY } = dragState;
        obj.set({
          left: Math.min(startX, pointer.x),
          top: Math.min(startY, pointer.y),
          width: Math.abs(pointer.x - startX),
          height: Math.abs(pointer.y - startY),
        });
        obj.setCoords();
        canvas.renderAll();
      } else if (dragState.type === "circle") {
        const { obj, startX, startY } = dragState;
        const dx = pointer.x - startX;
        const dy = pointer.y - startY;
        const radius = Math.sqrt(dx * dx + dy * dy) / 2;
        obj.set({
          left: (startX + pointer.x) / 2 - radius,
          top: (startY + pointer.y) / 2 - radius,
          radius,
        });
        obj.setCoords();
        canvas.renderAll();
      } else if (dragState.type === "line") {
        dragState.obj.set({ x2: pointer.x, y2: pointer.y });
        dragState.obj.setCoords();
        canvas.renderAll();
      } else if (dragState.type === "arrow") {
        dragState.obj.set({ x2: pointer.x, y2: pointer.y });
        dragState.obj.setCoords();
        canvas.renderAll();
      }
    });

    canvas.on("mouse:up", () => {
      if (!dragState) return;

      if (dragState.type === "pan") {
        canvas.defaultCursor = "grab";
        canvas.upperCanvasEl.style.cursor = "grab";
        dragState = null;
        return;
      }

      if (dragState.type === "arrow") {
        const line = dragState.obj;
        const x1 = line.x1, y1 = line.y1, x2 = line.x2, y2 = line.y2;
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.sqrt(dx * dx + dy * dy);
        if (len < 5) {
          canvas.remove(line);
          dragState = null;
          return;
        }
        const angle = Math.atan2(dy, dx);
        const headLen = Math.max(strokeWidthRef.current * 4, 10);
        const p1x = x2 - headLen * Math.cos(angle - Math.PI / 6);
        const p1y = y2 - headLen * Math.sin(angle - Math.PI / 6);
        const p2x = x2 - headLen * Math.cos(angle + Math.PI / 6);
        const p2y = y2 - headLen * Math.sin(angle + Math.PI / 6);
        const head = new Polygon(
          [{ x: x2, y: y2 }, { x: p1x, y: p1y }, { x: p2x, y: p2y }],
          { fill: strokeRef.current, stroke: "", strokeWidth: 0, selectable: true, evented: true },
        );
        canvas.add(head);
        canvas.renderAll();
      }

      if (dragState.type === "line") {
        const line = dragState.obj;
        const dx = line.x2 - line.x1, dy = line.y2 - line.y1;
        if (Math.sqrt(dx * dx + dy * dy) < 5) canvas.remove(line);
      }

      if (dragState.type === "rect" || dragState.type === "redact" || dragState.type === "highlight") {
        const { obj } = dragState;
        if (obj.width < 3 && obj.height < 3) {
          canvas.remove(obj);
        }
      }

      dragState = null;
    });

    const handleKeyDown = (e) => {
      const active = canvas.getActiveObject();
      if (e.key === "Delete" || e.key === "Backspace") {
        if (!active) return;
        if (active instanceof IText && active.isEditing) return;
        e.preventDefault();
        e.stopPropagation();
        canvas.remove(active);
        canvas.discardActiveObject();
        canvas.renderAll();
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (mod && (e.key === "z" || e.key === "Z")) return;
    };
    document.addEventListener("keydown", handleKeyDown);

    const persist = () => {
      saveCanvas();
      pushHistory(canvas);
      if (collabEnabled && sendAnnotationUpdate) {
        const json = canvas.toJSON(["src"]);
        sendAnnotationUpdate(pageNumber, json);
      }
    };
    canvas.on("object:added", persist);
    canvas.on("object:modified", persist);
    canvas.on("object:removed", persist);

    // Track image selection for ImageEditBar
    canvas.on("selection:created", (opt) => {
      const obj = opt.selected?.[0];
      if (obj instanceof FabricImage) setSelectedImage(obj);
      else setSelectedImage(null);
    });
    canvas.on("selection:updated", (opt) => {
      const obj = opt.selected?.[0];
      if (obj instanceof FabricImage) setSelectedImage(obj);
      else setSelectedImage(null);
    });
    canvas.on("selection:cleared", () => setSelectedImage(null));

    applyTool(canvas, toolRef.current, strokeRef.current, strokeWidthRef.current);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }

  useEffect(() => {
    saveCanvas();
    const cleanup = createCanvas();
    return () => {
      if (cleanup) cleanup();
      saveCanvas();
      destroyCanvas();
    };
  }, [pageNumber, revision]);

  useEffect(() => {
    const canvas = fabricRef.current;
    if (canvas) applyTool(canvas, activeTool, strokeRef.current, strokeWidthRef.current);
  }, [activeTool]);

  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || !pendingImage) return;
    FabricImage.fromURL(pendingImage).then((img) => {
      const maxW = canvas.width * 0.4;
      const maxH = canvas.height * 0.4;
      const scale = Math.min(maxW / img.width, maxH / img.height, 1);
      img.set({
        left: canvas.width / 2 - (img.width * scale) / 2,
        top: canvas.height / 2 - (img.height * scale) / 2,
        scaleX: scale, scaleY: scale,
      });
      canvas.add(img);
      canvas.setActiveObject(img);
      canvas.renderAll();
      if (onImagePlaced) onImagePlaced();
    });
  }, [pendingImage]);

  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const obj = canvas.getActiveObject();
    if (!obj) return;
    if (obj instanceof IText) {
      obj.set("fill", strokeColor);
      obj.set("fontSize", fontSize);
      obj.set("fontFamily", fontFamily);
      obj.set("fontWeight", bold ? "bold" : "normal");
      obj.set("fontStyle", italic ? "italic" : "normal");
      obj.set("underline", underlineFmt);
      obj.set("textAlign", textAlign);
      obj.set("lineHeight", lineHeight);
    } else {
      obj.set("stroke", strokeColor);
      obj.set("strokeWidth", strokeWidth);
      if (obj.fill && obj.fill !== "transparent") obj.set("fill", fillColor);
    }
    canvas.renderAll();
    saveCanvas();
  }, [strokeColor, fillColor, fontSize, fontFamily, strokeWidth, bold, italic, underlineFmt, textAlign, lineHeight]);

  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    if (activeTool === "draw") {
      // Re-apply tool to update pressure handler with new strokeWidth
      applyTool(canvas, activeTool, strokeColor, strokeWidth);
    }
  }, [strokeColor, strokeWidth, activeTool]);

  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const parent = wrapperRef.current?.closest(".relative");
    const pageEl = parent?.querySelector(".react-pdf__Page");
    if (!pageEl) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          canvas.setDimensions({ width, height });
          canvas.renderAll();
        }
      }
    });
    observer.observe(pageEl);
    return () => observer.disconnect();
  }, [pageNumber, revision, zoom]);

  return (
    <div className="absolute inset-0" style={{ pointerEvents: (activeTool === "textselect" || activeTool === "measure" || activeTool === "whiteout") ? "none" : "auto" }}>
      <div ref={wrapperRef} className="absolute inset-0" />
      {selectedImage && activeTool === "select" && (
        <ImageEditBar
          canvas={fabricRef.current}
          selectedImage={selectedImage}
          onDone={() => setSelectedImage(null)}
        />
      )}
    </div>
  );
});

export default CanvasOverlay;

function applyTool(canvas, tool, stroke, sw) {
  // Clean up previous pressure handler if any
  if (canvas.__pressureHandler) {
    canvas.off("mouse:move", canvas.__pressureHandler);
    canvas.__pressureHandler = null;
  }

  canvas.isDrawingMode = tool === "draw";
  if (tool === "draw") {
    canvas.freeDrawingBrush = new PencilBrush(canvas);
    canvas.freeDrawingBrush.color = stroke;
    canvas.freeDrawingBrush.width = sw;

    // Pressure-sensitive width: vary from sw*0.3 to sw*2.0 based on pointer pressure
    canvas.__pressureHandler = (opt) => {
      if (!canvas.isDrawingMode || !canvas.freeDrawingBrush) return;
      const pressure = opt.e && opt.e.pressure;
      if (pressure && pressure > 0) {
        // Map pressure (0..1) to width range [sw*0.3, sw*2.0]
        const minW = sw * 0.3;
        const maxW = sw * 2.0;
        canvas.freeDrawingBrush.width = minW + pressure * (maxW - minW);
      } else {
        // No pressure data (regular mouse) - use fixed width
        canvas.freeDrawingBrush.width = sw;
      }
    };
    canvas.on("mouse:move", canvas.__pressureHandler);
  }

  canvas.selection = tool === "select";
  canvas.defaultCursor =
    tool === "hand" ? "grab"
    : tool === "text" || tool === "sticky" ? "text"
    : tool === "eraser" || tool === "highlight" || tool === "underline" || tool === "redact" ? "crosshair"
    : tool === "image" ? "copy"
    : tool === "textselect" ? "text"
    : tool === "arrow" || tool === "line" || tool === "rectangle" || tool === "circle" ? "crosshair"
    : "default";

  const el = canvas.upperCanvasEl || canvas.wrapperEl;
  if (el) {
    el.style.pointerEvents = (tool === "textselect" || tool === "measure") ? "none" : "auto";
  }

  canvas.forEachObject((obj) => {
    if (tool === "select" || tool === "image") {
      obj.selectable = true;
      obj.evented = true;
    } else if (tool === "text" || tool === "sticky") {
      obj.selectable = obj instanceof IText;
      obj.evented = obj instanceof IText;
    } else if (tool === "eraser") {
      obj.selectable = false;
      obj.evented = true;
    } else {
      obj.selectable = false;
      obj.evented = false;
    }
  });
  canvas.renderAll();
}
