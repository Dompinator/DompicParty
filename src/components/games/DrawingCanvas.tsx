import { useEffect, useRef, useState } from 'react';
import { Eraser, RotateCcw, Trash2 } from 'lucide-react';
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
];

const BRUSH_SIZES = [
  { label: 'S', size: 4 },
  { label: 'M', size: 8 },
  { label: 'L', size: 16 },
  { label: 'XL', size: 28 },
];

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

function drawAllStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: DrawingStroke[],
  width: number,
  height: number,
) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const scale = width / VIRTUAL_W;

  for (const stroke of strokes) {
    if (!stroke.points || stroke.points.length === 0) continue;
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
      continue;
    }

    ctx.beginPath();
    ctx.moveTo(stroke.points[0][0] * width, stroke.points[0][1] * height);
    for (let i = 1; i < stroke.points.length; i += 1) {
      const [nx, ny] = stroke.points[i];
      ctx.lineTo(nx * width, ny * height);
    }
    ctx.stroke();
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
  const [eraser, setEraser] = useState(false);

  const activeStrokeRef = useRef<DrawingStroke | null>(null);
  const lastEmitRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const list = activeStrokeRef.current ? [...strokes, activeStrokeRef.current] : strokes;
    drawAllStrokes(ctx, list, canvas.width, canvas.height);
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
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const list = activeStrokeRef.current ? [...strokes, activeStrokeRef.current] : strokes;
    drawAllStrokes(ctx, list, canvas.width, canvas.height);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!editable) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedPoint(e);
    const stroke: DrawingStroke = {
      id: `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      color: eraser ? '#ffffff' : color,
      size: eraser ? Math.max(16, brushSize * 1.5) : brushSize,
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
            editable ? 'cursor-crosshair' : 'cursor-default'
          }`}
        />
      </div>

      {editable && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#140f1e] p-2.5">
          {/* Colors */}
          <div className="flex flex-wrap items-center gap-1.5">
            {PALETTE_COLORS.map((c) => {
              const active = !eraser && color === c;
              return (
                <button
                  key={c}
                  type="button"
                  aria-label={`Color ${c}`}
                  onClick={() => {
                    setEraser(false);
                    setColor(c);
                  }}
                  style={{ backgroundColor: c }}
                  className={`h-7 w-7 rounded-lg border-2 transition-transform cursor-pointer ${
                    active ? 'scale-110 border-white' : 'border-white/25 hover:scale-105'
                  }`}
                />
              );
            })}

            <button
              type="button"
              onClick={() => setEraser((prev) => !prev)}
              aria-pressed={eraser}
              className={`ml-1 inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                eraser
                  ? 'border-[#ff65ad] bg-[#ff65ad]/20 text-white'
                  : 'border-white/15 bg-white/[0.04] text-[#cfc2db] hover:text-white'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
              Eraser
            </button>
          </div>

          {/* Sizes & Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            {BRUSH_SIZES.map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={() => setBrushSize(b.size)}
                className={`h-7 min-w-[30px] rounded-lg border px-2 font-mono text-[11px] font-bold cursor-pointer ${
                  brushSize === b.size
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
                className="ml-1 inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/[0.1] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Undo
              </button>
            )}

            {onClear && (
              <button
                type="button"
                onClick={onClear}
                className="inline-flex items-center gap-1 rounded-lg border border-red-400/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-500/20 cursor-pointer"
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
