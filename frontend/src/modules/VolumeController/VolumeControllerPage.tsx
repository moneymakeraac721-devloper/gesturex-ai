import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useGestureXStore } from '../../store/useGestureXStore';
import { CameraViewport } from '../../components/camera/CameraViewport';
import { ModuleHeader } from '../../components/modules/ModuleHeader';
import { Badge } from '../../components/ui/Badge';
import { GlassCard } from '../../components/ui/GlassCard';

export const VolumeControllerPage: React.FC = () => {
  const { lastModuleResult, modules } = useGestureXStore();
  const modStatus = modules.find((m) => m.id === 'volume_controller');
  const isMine = lastModuleResult?.module === 'volume_controller';
  const available = isMine && 'available' in lastModuleResult ? Boolean(lastModuleResult.available) : (modStatus?.available ?? true);
  const volume = (isMine ? lastModuleResult?.volume : modStatus?.volume) as number | null | undefined;
  const target = (isMine ? lastModuleResult?.target_volume : null) as number | null | undefined;
  const muted = Boolean(isMine ? lastModuleResult?.muted : modStatus?.muted);
  const message = isMine
    ? String(lastModuleResult?.message || '')
    : String(modStatus?.status_detail || 'Adjust thumb-index spread to control volume.');

  return (
    <div>
      <ModuleHeader moduleId="volume_controller" />
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <CameraViewport compact mode="annotated" />
          <GlassCard>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                {muted ? <VolumeX className="h-6 w-6 text-red-400" /> : <Volume2 className="h-6 w-6 text-cyan-400" />}
                <div>
                  <div className="text-xs text-slate-400">System Volume</div>
                  <div className="font-display text-3xl font-bold text-white">
                    {volume != null ? `${Math.round(volume)}%` : 'Unavailable'}
                  </div>
                </div>
              </div>
              <Badge tone={!available ? 'red' : muted ? 'amber' : 'green'}>
                {!available ? 'API UNAVAILABLE' : muted ? 'MUTED' : 'LIVE AUDIO'}
              </Badge>
            </div>
            <div className="h-4 rounded-full bg-slate-900 border border-white/10 overflow-hidden relative">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500 transition-all duration-100"
                style={{ width: `${Math.max(0, Math.min(100, volume ?? target ?? 0))}%` }}
              />
            </div>
            {target != null && (
              <p className="text-xs text-slate-400 mt-2 font-mono">
                Gesture target: {Math.round(target)}% {message ? `• ${message}` : ''}
              </p>
            )}
          </GlassCard>
        </div>

        <GlassCard className="space-y-4">
          <h2 className="font-display font-semibold text-white">Mapping & Adapter</h2>
          <div className="space-y-2 text-xs">
            {[
              ['Thumb–Index Distance', 'Scale volume 0–100%'],
              ['Closed Fist', 'Mute system audio'],
              ['Open Palm', 'Unmute system audio'],
            ].map(([g, a]) => (
              <div key={g} className="rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2.5 flex justify-between">
                <span className="text-cyan-300 font-medium">{g}</span>
                <span className="text-slate-300">{a}</span>
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-slate-300">
            <div className="text-slate-400 mb-1">Platform Status</div>
            <div>{message}</div>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
