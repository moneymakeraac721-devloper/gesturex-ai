import React from 'react';
import { Hand } from 'lucide-react';
import { useGestureXStore } from '../../../store/useGestureXStore';
import { CameraViewport } from '../../../components/camera/CameraViewport';
import { Badge } from '../../../components/ui/Badge';
import { formatGestureLabel } from '../../../utils/format';
import type { Gesture3DMappings, InteractionMode } from '../types';

interface GestureMonitorProps {
  interactionMode: InteractionMode;
  frozen: boolean;
  mappings: Gesture3DMappings;
  onChangeMappings: (next: Gesture3DMappings) => void;
}

const MODE_BADGE: Record<InteractionMode, { label: string; tone: 'cyan' | 'purple' | 'green' | 'amber' | 'slate' }> = {
  idle: { label: 'STANDBY', tone: 'slate' },
  rotate: { label: 'ROTATE', tone: 'cyan' },
  grab_move: { label: 'GRAB & MOVE', tone: 'purple' },
  scale: { label: 'TWO-HAND SCALE', tone: 'green' },
  freeze: { label: 'FROZEN', tone: 'amber' },
  wireframe: { label: 'WIREFRAME TOGGLE', tone: 'cyan' },
  reset: { label: 'RESET', tone: 'green' },
};

export const GestureMonitor: React.FC<GestureMonitorProps> = ({
  interactionMode,
  frozen,
  mappings,
  onChangeMappings,
}) => {
  const { hands, currentGesture } = useGestureXStore();
  const modeInfo = MODE_BADGE[frozen ? 'freeze' : interactionMode];

  return (
    <div className="space-y-3 text-xs">
      <CameraViewport compact mode="annotated" showControls />

      <div className="rounded-xl bg-space-950/60 border border-white/10 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1.5">
            <Hand className="h-3.5 w-3.5 text-cyan-400" /> Interaction Mode
          </span>
          <Badge tone={modeInfo.tone}>{modeInfo.label}</Badge>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Gesture</span>
          <span className="font-semibold text-white">{formatGestureLabel(currentGesture.name)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Confidence</span>
          <span className="font-mono text-cyan-300">{Math.round(currentGesture.confidence * 100)}%</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Hands Tracked</span>
          <span className="font-mono text-white">
            {hands.length > 0 ? `${hands.length} (${hands.map((h) => h.handedness).join(', ')})` : '0'}
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-[10px] uppercase tracking-widest text-slate-400">Gesture Mappings</div>
        {(
          [
            ['open_palm', 'Open Palm', ['rotate', 'grab_move', 'freeze', 'none']],
            ['pinch_index', 'Pinch (Thumb+Index)', ['grab_move', 'rotate', 'freeze', 'none']],
            ['two_hands', 'Two Hands', ['scale', 'none']],
            ['fist', 'Closed Fist', ['freeze', 'none']],
            ['two_fingers', 'Two Fingers', ['toggle_wireframe', 'reset_model', 'none']],
            ['thumbs_up', 'Thumbs Up', ['reset_model', 'toggle_wireframe', 'none']],
          ] as const
        ).map(([key, label, options]) => (
          <div key={key} className="flex items-center justify-between gap-2">
            <span className="text-slate-300 truncate">{label}</span>
            <select
              value={mappings[key]}
              onChange={(e) =>
                onChangeMappings({ ...mappings, [key]: e.target.value } as Gesture3DMappings)
              }
              className="rounded-lg bg-slate-900 border border-white/10 px-2 py-1 text-[10px] text-cyan-200"
            >
              {options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
};
