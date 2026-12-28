import React from 'react';
import { Film, Pause, Play, Repeat, Square } from 'lucide-react';
import type { LoadedModelBundle } from '../types';
import { Button } from '../../../components/ui/Button';

interface AnimationControllerProps {
  bundle: LoadedModelBundle | null;
  activeClipIndex: number;
  playing: boolean;
  loop: boolean;
  speed: number;
  currentTime: number;
  duration: number;
  onSelectClip: (idx: number) => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onToggleLoop: () => void;
  onSpeedChange: (speed: number) => void;
  onSeek: (time: number) => void;
}

export const AnimationController: React.FC<AnimationControllerProps> = ({
  bundle,
  activeClipIndex,
  playing,
  loop,
  speed,
  currentTime,
  duration,
  onSelectClip,
  onTogglePlay,
  onStop,
  onToggleLoop,
  onSpeedChange,
  onSeek,
}) => {
  if (!bundle || bundle.animations.length === 0) {
    return (
      <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3.5 text-xs text-slate-400 flex items-start gap-2.5">
        <Film className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
        <span>
          No embedded animations found. You can still manipulate this model using hand gestures.
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-3 text-xs">
      <select
        value={activeClipIndex}
        onChange={(e) => onSelectClip(Number(e.target.value))}
        className="w-full rounded-lg bg-slate-900 border border-white/10 px-2.5 py-1.5 text-white"
      >
        {bundle.metadata.animationNames.map((name, idx) => (
          <option key={idx} value={idx}>
            {name}
          </option>
        ))}
      </select>

      <div className="flex items-center gap-2">
        <Button size="sm" variant="primary" onClick={onTogglePlay} className="flex-1">
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {playing ? 'Pause' : 'Play'}
        </Button>
        <Button size="sm" variant="secondary" onClick={onStop} title="Stop animation">
          <Square className="h-3.5 w-3.5" />
        </Button>
        <Button
          size="sm"
          variant={loop ? 'outline' : 'ghost'}
          onClick={onToggleLoop}
          title="Toggle loop"
        >
          <Repeat className="h-3.5 w-3.5" />
        </Button>
      </div>

      <label className="block space-y-1">
        <div className="flex justify-between font-mono text-[10px] text-slate-400">
          <span>Timeline</span>
          <span>
            {currentTime.toFixed(2)}s / {duration.toFixed(2)}s
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(0.1, duration)}
          step={0.02}
          value={Math.min(currentTime, duration || 0.1)}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="w-full accent-cyan-400"
        />
      </label>

      <label className="block space-y-1">
        <div className="flex justify-between text-[11px]">
          <span className="text-slate-400">Speed</span>
          <span className="font-mono text-cyan-300">{speed.toFixed(1)}x</span>
        </div>
        <input
          type="range"
          min={0.1}
          max={3}
          step={0.1}
          value={speed}
          onChange={(e) => onSpeedChange(Number(e.target.value))}
          className="w-full accent-purple-400"
        />
      </label>
    </div>
  );
};
