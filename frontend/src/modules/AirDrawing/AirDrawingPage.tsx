import React, { useEffect, useRef, useState } from 'react';
import { Download, Eraser, Paintbrush, Redo2, Trash2, Undo2 } from 'lucide-react';
import { useGestureXStore } from '../../store/useGestureXStore';
import { CameraViewport } from '../../components/camera/CameraViewport';
import { ModuleHeader } from '../../components/modules/ModuleHeader';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { GlassCard } from '../../components/ui/GlassCard';

const COLORS = ['#22d3ee', '#3b82f6', '#a855f7', '#34d399', '#f472b6', '#facc15', '#ffffff'];

export const AirDrawingPage: React.FC = () => {
  const { hands, currentGesture, activeModule, lastModuleResult } = useGestureXStore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const undoStack = useRef<ImageData[]>([]);
  const redoStack = useRef<ImageData[]>([]);

  const [tool, setTool] = useState<'brush' | 'eraser'>('brush');
  const [color, setColor] = useState('#22d3ee');
  const [brushSize, setBrushSize] = useState(6);
  const [clearOpen, setClearOpen] = useState(false);

  const toolRef = useRef(tool);
  const colorRef = useRef(color);
  const brushSizeRef = useRef(brushSize);
  toolRef.current = tool;
  colorRef.current = color;
  brushSizeRef.current = brushSize;

  const pushUndoSnapshot = () => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    undoStack.current.push(ctx.getImageData(0, 0, c.width, c.height));
    if (undoStack.current.length > 25) undoStack.current.shift();
    redoStack.current = [];
  };

  // Drive canvas from real hand landmarks when Air Drawing is active
  useEffect(() => {
    if (activeModule !== 'air_drawing') {
      lastPtRef.current = null;
      return;
    }
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;

    const hand = hands[0];
    if (!hand || hand.landmarks.length < 21) {
      lastPtRef.current = null;
      return;
    }

    if (currentGesture.name === 'three_fingers' && currentGesture.state === 'EXECUTED') {
      setTool((t) => (t === 'brush' ? 'eraser' : 'brush'));
    }

    const activeTool =
      currentGesture.name === 'two_fingers' ? 'eraser' : currentGesture.name === 'one_finger' ? 'brush' : toolRef.current;

    const drawing = currentGesture.name === 'one_finger' || currentGesture.name === 'two_fingers';
    const isMine = lastModuleResult?.module === 'air_drawing';
    const pt = (isMine && lastModuleResult?.point
      ? lastModuleResult.point
      : { x: hand.landmarks[8].x, y: hand.landmarks[8].y }) as { x: number; y: number };

    const x = pt.x * c.width;
    const y = pt.y * c.height;

    if (!drawing) {
      lastPtRef.current = null;
      return;
    }

    if (!lastPtRef.current) {
      pushUndoSnapshot();
      lastPtRef.current = { x, y };
      return;
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = activeTool === 'eraser' ? brushSizeRef.current * 3.5 : brushSizeRef.current;
    if (activeTool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = colorRef.current;
    }
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();
    lastPtRef.current = { x, y };
  }, [hands, currentGesture, activeModule, lastModuleResult]);

  // Also allow mouse drawing directly for testing / accessibility
  const pointerDown = useRef(false);
  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>, start = false) => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const rect = c.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * c.width;
    const y = ((e.clientY - rect.top) / rect.height) * c.height;
    if (start) {
      pushUndoSnapshot();
      pointerDown.current = true;
      lastPtRef.current = { x, y };
      return;
    }
    if (!pointerDown.current || !lastPtRef.current) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = tool === 'eraser' ? brushSize * 3.5 : brushSize;
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();
    lastPtRef.current = { x, y };
  };

  const undo = () => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || undoStack.current.length === 0) return;
    redoStack.current.push(ctx.getImageData(0, 0, c.width, c.height));
    const snap = undoStack.current.pop();
    if (snap) ctx.putImageData(snap, 0, 0);
  };

  const redo = () => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || redoStack.current.length === 0) return;
    undoStack.current.push(ctx.getImageData(0, 0, c.width, c.height));
    const snap = redoStack.current.pop();
    if (snap) ctx.putImageData(snap, 0, 0);
  };

  const exportPng = () => {
    const c = canvasRef.current;
    if (!c) return;
    const url = c.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `gesturex-air-drawing-${Date.now()}.png`;
    a.click();
  };

  const clearCanvas = () => {
    setClearOpen(false);
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    pushUndoSnapshot();
    ctx.clearRect(0, 0, c.width, c.height);
  };

  return (
    <div>
      <ModuleHeader
        moduleId="air_drawing"
        extra={
          <Button variant="secondary" size="sm" onClick={exportPng}>
            <Download className="h-3.5 w-3.5" /> Export PNG
          </Button>
        }
      />

      <div className="grid xl:grid-cols-4 gap-6">
        <div className="xl:col-span-3 space-y-4">
          <GlassCard padding="sm">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <Button size="sm" variant={tool === 'brush' ? 'primary' : 'secondary'} onClick={() => setTool('brush')}>
                  <Paintbrush className="h-3.5 w-3.5" /> Brush
                </Button>
                <Button size="sm" variant={tool === 'eraser' ? 'primary' : 'secondary'} onClick={() => setTool('eraser')}>
                  <Eraser className="h-3.5 w-3.5" /> Eraser
                </Button>
                <Button size="sm" variant="ghost" onClick={undo} title="Undo">
                  <Undo2 className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" onClick={redo} title="Redo">
                  <Redo2 className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="danger" onClick={() => setClearOpen(true)}>
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </Button>
              </div>
              <div className="flex items-center gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setColor(c);
                      setTool('brush');
                    }}
                    className={`h-6 w-6 rounded-full border-2 transition ${color === c ? 'border-white scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                    aria-label={`Select color ${c}`}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-400 mb-3">
              <span>Brush Size</span>
              <input
                type="range"
                min={2}
                max={24}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-40 accent-cyan-400"
              />
              <span className="font-mono text-cyan-300">{brushSize}px</span>
            </div>

            <div className="rounded-xl overflow-hidden border border-white/10 bg-[#050814]">
              <canvas
                ref={canvasRef}
                width={960}
                height={540}
                className="w-full h-auto block cursor-crosshair touch-none"
                onPointerDown={(e) => handlePointer(e, true)}
                onPointerMove={(e) => handlePointer(e, false)}
                onPointerUp={() => {
                  pointerDown.current = false;
                  lastPtRef.current = null;
                }}
                onPointerLeave={() => {
                  pointerDown.current = false;
                  lastPtRef.current = null;
                }}
              />
            </div>
          </GlassCard>
        </div>

        <div className="space-y-4">
          <CameraViewport compact mode="annotated" />
          <GlassCard className="space-y-2 text-xs">
            <h3 className="font-display font-semibold text-white mb-2">Air Gestures</h3>
            <div className="flex justify-between text-slate-300"><span className="text-cyan-300">One Finger</span><span>Draw</span></div>
            <div className="flex justify-between text-slate-300"><span className="text-cyan-300">Two Fingers</span><span>Eraser</span></div>
            <div className="flex justify-between text-slate-300"><span className="text-cyan-300">Three Fingers</span><span>Switch Tool</span></div>
            <div className="flex justify-between text-slate-300"><span className="text-cyan-300">Open Palm</span><span>Stop Drawing</span></div>
          </GlassCard>
        </div>
      </div>

      <ConfirmDialog
        open={clearOpen}
        title="Clear Drawing Canvas?"
        description="This clears all strokes on the Air Drawing canvas (you can still undo immediately afterward)."
        confirmLabel="Clear Canvas"
        danger
        onConfirm={clearCanvas}
        onCancel={() => setClearOpen(false)}
      />
    </div>
  );
};
