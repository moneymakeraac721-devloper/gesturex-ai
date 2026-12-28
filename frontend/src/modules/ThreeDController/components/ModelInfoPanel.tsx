import React from 'react';
import { Camera, Grid3x3, Move, RotateCcw } from 'lucide-react';
import type { LoadedModelBundle, Vec3 } from '../types';
import { Button } from '../../../components/ui/Button';

interface ModelInfoPanelProps {
  bundle: LoadedModelBundle | null;
  position: Vec3;
  rotation: Vec3;
  scale: number;
  showGrid: boolean;
  showAxes: boolean;
  showBBox: boolean;
  onChangePosition: (p: Vec3) => void;
  onChangeRotation: (r: Vec3) => void;
  onChangeScale: (s: number) => void;
  onToggleGrid: () => void;
  onToggleAxes: () => void;
  onToggleBBox: () => void;
  onScreenshot: () => void;
  onResetAll: () => void;
}

function formatBytes(bytes: number | null): string {
  if (bytes == null) return 'Built-in procedural';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ModelInfoPanel: React.FC<ModelInfoPanelProps> = ({
  bundle,
  position,
  rotation,
  scale,
  showGrid,
  showAxes,
  showBBox,
  onChangePosition,
  onChangeRotation,
  onChangeScale,
  onToggleGrid,
  onToggleAxes,
  onToggleBBox,
  onScreenshot,
  onResetAll,
}) => {
  const m = bundle?.metadata;

  return (
    <div className="space-y-4 text-xs">
      {/* Metadata */}
      <div className="rounded-xl bg-space-950/60 border border-white/10 p-3 space-y-1.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300 mb-1.5">
          Model Telemetry
        </div>
        {m ? (
          <>
            <div className="flex justify-between gap-2"><span className="text-slate-400">File</span><span className="text-white truncate max-w-[140px]">{m.fileName}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Format</span><span className="font-mono uppercase text-cyan-200">{m.format}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Size</span><span className="font-mono text-slate-200">{formatBytes(m.fileSizeBytes)}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Dimensions</span><span className="font-mono text-slate-200">{m.dimensions.x} × {m.dimensions.y} × {m.dimensions.z}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Meshes</span><span className="font-mono text-white">{m.meshCount}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Vertices</span><span className="font-mono text-white">{m.vertexCount.toLocaleString()}{m.vertexCountEstimated ? ' (est.)' : ''}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Materials</span><span className="font-mono text-white">{m.materialCount}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Textures</span><span className="font-mono text-white">{m.textureCount}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Animations</span><span className="font-mono text-white">{m.animationCount}</span></div>
          </>
        ) : (
          <p className="text-slate-500">No model loaded.</p>
        )}
      </div>

      {/* Transform Controls */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-white uppercase tracking-wider text-[10px] flex items-center gap-1">
            <Move className="h-3 w-3 text-cyan-400" /> Transform
          </span>
          <button type="button" onClick={onResetAll} className="text-[10px] text-cyan-300 hover:underline flex items-center gap-1">
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(['x', 'y', 'z'] as const).map((axis) => (
            <label key={`pos-${axis}`} className="space-y-0.5">
              <span className="text-[10px] text-slate-500 uppercase">Pos {axis}</span>
              <input
                type="number"
                step={0.1}
                value={position[axis]}
                onChange={(e) => onChangePosition({ ...position, [axis]: Number(e.target.value) })}
                className="w-full rounded-lg bg-slate-900 border border-white/10 px-2 py-1 font-mono text-[11px] text-white"
              />
            </label>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(['x', 'y', 'z'] as const).map((axis) => (
            <label key={`rot-${axis}`} className="space-y-0.5">
              <span className="text-[10px] text-slate-500 uppercase">Rot {axis}</span>
              <input
                type="number"
                step={0.1}
                value={rotation[axis]}
                onChange={(e) => onChangeRotation({ ...rotation, [axis]: Number(e.target.value) })}
                className="w-full rounded-lg bg-slate-900 border border-white/10 px-2 py-1 font-mono text-[11px] text-white"
              />
            </label>
          ))}
        </div>
        <label className="block space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-400">Scale</span>
            <span className="font-mono text-cyan-300">{scale.toFixed(2)}×</span>
          </div>
          <input
            type="range"
            min={0.2}
            max={4}
            step={0.05}
            value={scale}
            onChange={(e) => onChangeScale(Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </label>
      </div>

      {/* Stage Toggles */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={onToggleGrid}
          className={`rounded-lg border py-1.5 text-[10px] font-medium flex items-center justify-center gap-1 ${showGrid ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200' : 'border-white/10 text-slate-400'}`}
        >
          <Grid3x3 className="h-3 w-3" /> Grid
        </button>
        <button
          type="button"
          onClick={onToggleAxes}
          className={`rounded-lg border py-1.5 text-[10px] font-medium ${showAxes ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200' : 'border-white/10 text-slate-400'}`}
        >
          Axes
        </button>
        <button
          type="button"
          onClick={onToggleBBox}
          className={`rounded-lg border py-1.5 text-[10px] font-medium ${showBBox ? 'border-purple-400/50 bg-purple-500/15 text-purple-200' : 'border-white/10 text-slate-400'}`}
        >
          BBox
        </button>
      </div>

      <Button size="sm" variant="outline" onClick={onScreenshot} className="w-full">
        <Camera className="h-3.5 w-3.5" /> Export PNG Screenshot
      </Button>
    </div>
  );
};
