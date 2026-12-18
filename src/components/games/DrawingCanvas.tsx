import { useEffect, useRef, useState } from 'react';
import { Brush, Eraser, PaintBucket, RotateCcw, Trash2 } from 'lucide-react';
import type { DrawingStroke } from '../../shared/types';

const PALETTE_COLORS = [
  '#111827', // ink black
  '#ef4444', // red
  '#f97316', // orange
  '#eab308', // yellow
  '#22c55e', // green
  '#06b6d4', // cyan
  '#3b82f6', // blue
  '#a855f7', // purple
  '#ec4899', // pink
  '#92400e', // brown
  '#ffffff', // pure white
];

const BRUSH_SIZES = [
  { label: 'S', size: 4 },
  { label: 'M', size: 8 },
  { label: 'L', size: 16 },
  { label: 'XL', size: 28 },
];

type CanvasTool = 'brush' | 'fill' | 'eraser';

interface DrawingCanvasProps {
  strokes: DrawingStroke[];
  editable: boolean;
  onStrokeLive?: (stroke: DrawingStroke) => void;
  onStrokeComplete?: (stroke: DrawingStroke) => void;
  onUndo?: () => void;
  onClear?: () => void;
  className?: string;
}

const VIRTUAL_W = 640;
const VIRTUAL_H = 440;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [Number.isNaN(r) ? 17 : r, Number.isNaN(g) ? 24 : g, Number.isNaN(b) ? 39 : b];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return [Number.isNaN(r) ? 17 : r, Number.isNaN(g) ? 24 : g, Number.isNaN(b) ? 39 : b];
  }
  return [17, 24, 39];
}

function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  nx: number,
  ny: number,
  fillHex: string,
) {
  const sx = Math.max(0, Math.min(width - 1, Math.floor(nx * width)));
  const sy = Math.max(0, Math.min(height - 1, Math.floor(ny * height)));

  const img = ctx.getImageData(0, 0, width, height);
  const data = img.data;
  const startIdx = (sy * width + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const [fr, fg, fb] = hexToRgb(fillHex);

  if (Math.abs(sr - fr) <= 6 && Math.abs(sg - fg) <= 6 && Math.abs(sb - fb) <= 6) {
    return;
  }

  const totalPixels = width * height;
  const visited = new Uint8Array(totalPixels);
  const stack = new Int32Array(totalPixels);
  let top = 0;

  const startPos = sy * width + sx;
  stack[top++] = startPos;
  visited[startPos] = 1;

  const tolerance = 74;

  while (top > 0) {
    const pos = stack[--top];
    const pIdx = pos * 4;
    const dr = Math.abs(data[pIdx] - sr);
    const dg = Math.abs(data[pIdx + 1] - sg);
    const db = Math.abs(data[pIdx + 2] - sb);
    if (dr + dg + db > tolerance) continue;

    data[pIdx] = fr;
    data[pIdx + 1] = fg;
    data[pIdx + 2] = fb;
    data[pIdx + 3] = 255;

    const x = pos % width;
    const y = (pos - x) / width;

    if (x > 0) {
      const left = pos - 1;
      if (!visited[left]) {
        visited[left] = 1;
        stack[top++] = left;
      }
    }
    if (x < width - 1) {
      const right = pos + 1;
      if (!visited[right]) {
        visited[right] = 1;
        stack[top++] = right;
      }
    }
    if (y > 0) {
      const up = pos - width;
      if (!visited[up]) {
        visited[up] = 1;
        stack[top++] = up;
      }
    }
    if (y < height - 1) {
      const down = pos + width;
      if (!visited[down]) {
        visited[down] = 1;
        stack[top++] = down;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
}

function drawSingleStroke(
  ctx: CanvasRenderingContext2D,
  stroke: DrawingStroke,
  width: number,
  height: number,
) {
  if (!stroke.points || stroke.points.length === 0) return;

  if (stroke.kind === 'fill') {
    const [nx, ny] = stroke.points[0];
    floodFillCanvas(ctx, width, height, nx, ny, stroke.color);
    return;
  }

  const scale = width / VIRTUAL_W;
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.5, stroke.size * scale);

  if (stroke.points.length === 1) {
    const [nx, ny] = stroke.points[0];
    ctx.beginPath();
    ctx.arc(nx * width, ny * height, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(stroke.points[0][0] * width, stroke.points[0][1] * height);
  for (let i = 1; i < stroke.points.length; i += 1) {
    const [nx, ny] = stroke.points[i];
    ctx.lineTo(nx * width, ny * height);
  }
  ctx.stroke();
}

function drawAllStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: DrawingStroke[],
  width: number,
  height: number,
) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  for (const stroke of strokes) {
    drawSingleStroke(ctx, stroke, width, height);
  }
}

export function DrawingCanvas({
  strokes,
  editable,
  onStrokeLive,
  onStrokeComplete,
  onUndo,
  onClear,
  className = '',
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [color, setColor] = useState('#111827');
  const [brushSize, setBrushSize] = useState(8);
  const [tool, setTool] = useState<CanvasTool>('brush');

  const activeStrokeRef = useRef<DrawingStroke | null>(null);
  const lastEmitRef = useRef<number>(0);
  const cachedKeyRef = useRef<string>('');
  const cachedImageRef = useRef<ImageData | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const key = strokes
      .map((s) => `${s.id}:${s.points.length}:${s.kind || 's'}:${s.color}`)
      .join('|');

    if (cachedKeyRef.current !== key || !cachedImageRef.current) {
      drawAllStrokes(ctx, strokes, canvas.width, canvas.height);
      cachedImageRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
      cachedKeyRef.current = key;
    } else {
      ctx.putImageData(cachedImageRef.current, 0, 0);
    }

    if (activeStrokeRef.current) {
      drawSingleStroke(ctx, activeStrokeRef.current, canvas.width, canvas.height);
    }
  }, [strokes]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    return [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000];
  };

  const redrawLocal = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    if (cachedImageRef.current) {
      ctx.putImageData(cachedImageRef.current, 0, 0);
    } else {
      drawAllStrokes(ctx, strokes, canvas.width, canvas.height);
    }
    if (activeStrokeRef.current) {
      drawSingleStroke(ctx, activeStrokeRef.current, canvas.width, canvas.height);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!editable) return;
    const pt = getNormalizedPoint(e);

    if (tool === 'fill') {
      const fillStroke: DrawingStroke = {
        id: `fl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'fill',
        color,
        size: 1,
        points: [pt],
      };
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });
      if (canvas && ctx) {
        drawSingleStroke(ctx, fillStroke, canvas.width, canvas.height);
        cachedImageRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
      }
      onStrokeComplete?.(fillStroke);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const stroke: DrawingStroke = {
      id: `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'stroke',
      color: tool === 'eraser' ? '#ffffff' : color,
      size: tool === 'eraser' ? Math.max(16, brushSize * 1.5) : brushSize,
      points: [pt],
    };
    activeStrokeRef.current = stroke;
    redrawLocal();
    lastEmitRef.current = Date.now();
    onStrokeLive?.({ ...stroke, points: [...stroke.points] });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!editable || !activeStrokeRef.current) return;
    const pt = getNormalizedPoint(e);
    const pts = activeStrokeRef.current.points;
    const last = pts[pts.length - 1];
    if (last && Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 0.004) return;
    if (pts.length >= 390) return;

    pts.push(pt);
    redrawLocal();

    const now = Date.now();
    if (onStrokeLive && now - lastEmitRef.current >= 75) {
      lastEmitRef.current = now;
      onStrokeLive({
        ...activeStrokeRef.current,
        points: [...pts],
      });
    }
  };

  const finishStroke = () => {
    if (!activeStrokeRef.current) return;
    const done: DrawingStroke = {
      ...activeStrokeRef.current,
      points: [...activeStrokeRef.current.points],
    };
    activeStrokeRef.current = null;
    onStrokeComplete?.(done);
  };

  return (
    <div className={`flex flex-col gap-2.5 ${className}`}>
      <div className="relative overflow-hidden rounded-xl border border-white/15 bg-white shadow-inner">
        <canvas
          ref={canvasRef}
          width={VIRTUAL_W}
          height={VIRTUAL_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          style={{ touchAction: 'none' }}
          className={`block w-full aspect-[16/11] ${
            !editable ? 'cursor-default' : tool === 'fill' ? 'cursor-cell' : 'cursor-crosshair'
          }`}
        />
      </div>

      {editable && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#140f1e] p-2.5">
          {/* Colors + Tool Switcher */}
          <div className="flex flex-wrap items-center gap-1.5">
            {PALETTE_COLORS.map((c) => {
              const active = tool !== 'eraser' && color === c;
              return (
                <button
                  key={c}
                  type="button"
                  aria-label={`Color ${c}`}
                  onClick={() => {
                    if (tool === 'eraser') setTool('brush');
                    setColor(c);
                  }}
                  style={{ backgroundColor: c }}
                  className={`h-7 w-7 rounded-lg border-2 transition-transform cursor-pointer ${
                    active ? 'scale-110 border-white ring-2 ring-[#ff65ad]/60' : 'border-white/25 hover:scale-105'
                  }`}
                />
              );
            })}

            <div className="ml-1 flex items-center gap-1 border-l border-white/10 pl-2">
              <button
                type="button"
                onClick={() => setTool('brush')}
                aria-pressed={tool === 'brush'}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  tool === 'brush'
                    ? 'border-[#34d399] bg-[#34d399]/20 text-white'
                    : 'border-white/15 bg-white/[0.04] text-[#cfc2db] hover:text-white'
                }`}
              >
                <Brush className="h-3.5 w-3.5" />
                Brush
              </button>

              <button
                type="button"
                onClick={() => setTool('fill')}
                aria-pressed={tool === 'fill'}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  tool === 'fill'
                    ? 'border-[#ffd184] bg-[#ffd184]/20 text-white'
                    : 'border-white/15 bg-white/[0.04] text-[#cfc2db] hover:text-white'
                }`}
              >
                <PaintBucket className="h-3.5 w-3.5" />
                Fill
              </button>

              <button
                type="button"
                onClick={() => setTool('eraser')}
                aria-pressed={tool === 'eraser'}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  tool === 'eraser'
                    ? 'border-[#ff65ad] bg-[#ff65ad]/20 text-white'
                    : 'border-white/15 bg-white/[0.04] text-[#cfc2db] hover:text-white'
                }`}
              >
                <Eraser className="h-3.5 w-3.5" />
                Eraser
              </button>
            </div>
          </div>

          {/* Sizes & Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            {BRUSH_SIZES.map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={() => {
                  if (tool === 'fill') setTool('brush');
                  setBrushSize(b.size);
                }}
                className={`h-7 min-w-[30px] rounded-lg border px-2 font-mono text-[11px] font-bold cursor-pointer ${
                  brushSize === b.size && tool !== 'fill'
                    ? 'border-[#a77aff] bg-[#a77aff]/25 text-white'
                    : 'border-white/12 bg-white/[0.03] text-[#a99fb3] hover:text-white'
                }`}
              >
                {b.label}
              </button>
            ))}

            {onUndo && (
              <button
                type="button"
                onClick={onUndo}
                className="ml-1 inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/[0.1] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Undo
              </button>
            )}

            {onClear && (
              <button
                type="button"
                onClick={onClear}
                className="inline-flex items-center gap-1 rounded-lg border border-red-400/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-500/20 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
