import React from 'react';
import type { HandData } from '../../types/protocol';
import { cn } from '../../utils/format';

const FINGERS = [
  { key: 'thumb', label: 'Thumb' },
  { key: 'index', label: 'Index' },
  { key: 'middle', label: 'Middle' },
  { key: 'ring', label: 'Ring' },
  { key: 'pinky', label: 'Pinky' },
] as const;

export const FingerStatusBar: React.FC<{ hand?: HandData }> = ({ hand }) => {
  return (
    <div className="grid grid-cols-5 gap-2">
      {FINGERS.map(({ key, label }) => {
        const up = hand ? hand.finger_states[key] : false;
        const conf = hand ? Math.round((hand.finger_states.confidences?.[key] ?? 0) * 100) : 0;
        return (
          <div
            key={key}
            className={cn(
              'rounded-xl border px-2 py-2.5 text-center transition-all',
              up
                ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200 shadow-glowCyan'
                : 'bg-slate-900/60 border-white/10 text-slate-400',
            )}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider">{label}</div>
            <div className="mt-1 text-xs font-mono">{up ? 'UP' : 'DOWN'}</div>
            <div className="mt-1.5 h-1 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={cn('h-full rounded-full transition-all', up ? 'bg-cyan-400' : 'bg-slate-600')}
                style={{ width: `${hand ? conf : 0}%` }}
              />
            </div>
            <div className="mt-1 text-[10px] text-slate-400 font-mono">{hand ? `${conf}%` : '—'}</div>
          </div>
        );
      })}
    </div>
  );
};
