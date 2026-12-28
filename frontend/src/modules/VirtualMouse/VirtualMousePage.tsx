import React from 'react';
import { MousePointerClick } from 'lucide-react';
import { useGestureXStore } from '../../store/useGestureXStore';
import { CameraViewport } from '../../components/camera/CameraViewport';
import { ModuleHeader } from '../../components/modules/ModuleHeader';
import { Badge } from '../../components/ui/Badge';
import { GlassCard } from '../../components/ui/GlassCard';

export const VirtualMousePage: React.FC = () => {
  const { lastModuleResult, armed } = useGestureXStore();
  const isMine = lastModuleResult?.module === 'virtual_mouse';
  const cursor = (isMine ? lastModuleResult?.cursor : null) as { x: number; y: number } | null;
  const action = isMine ? String(lastModuleResult?.action || 'idle') : 'idle';
  const message = isMine ? String(lastModuleResult?.message || '') : 'Activate module and arm control to move OS cursor.';

  return (
    <div>
      <ModuleHeader moduleId="virtual_mouse" />
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <CameraViewport compact mode="annotated" />
          <GlassCard>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-white text-sm flex items-center gap-2">
                <MousePointerClick className="h-4 w-4 text-cyan-400" /> Virtual Trackpad Preview
              </h2>
              <Badge tone={armed ? 'amber' : 'slate'}>{armed ? 'OS CONTROL ARMED' : 'PREVIEW ONLY'}</Badge>
            </div>
            <div className="relative h-48 rounded-xl bg-space-950 border border-white/10 overflow-hidden">
              <div
                className="absolute h-4 w-4 -ml-2 -mt-2 rounded-full bg-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.9)] transition-all duration-75"
                style={{ left: `${(cursor?.x ?? 0.5) * 100}%`, top: `${(cursor?.y ?? 0.5) * 100}%` }}
              />
              <div className="absolute bottom-2 left-3 text-[11px] font-mono text-slate-400">
                x: {(cursor?.x ?? 0.5).toFixed(3)} • y: {(cursor?.y ?? 0.5).toFixed(3)} • action: {action}
              </div>
            </div>
          </GlassCard>
        </div>

        <GlassCard className="space-y-4">
          <h2 className="font-display font-semibold text-white">Gesture Controls</h2>
          <div className="space-y-2 text-xs">
            {[
              ['Index Finger', 'Move Cursor (smoothed)'],
              ['Thumb + Index Pinch', 'Left Click (double-tap supported)'],
              ['Sustained Pinch', 'Drag & Drop'],
              ['Thumb + Middle Pinch', 'Right Click'],
              ['Two Fingers Vertical', 'Scroll Up / Down'],
              ['Closed Fist', 'Pause Tracking'],
            ].map(([g, a]) => (
              <div key={g} className="rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2.5 flex justify-between gap-2">
                <span className="text-cyan-300 font-medium">{g}</span>
                <span className="text-slate-300 text-right">{a}</span>
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-slate-300">
            <div className="text-slate-400 mb-1">Latest Status</div>
            <div>{message}</div>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
