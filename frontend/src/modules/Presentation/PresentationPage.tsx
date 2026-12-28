import React, { useEffect, useState } from 'react';
import { Presentation, Save } from 'lucide-react';
import { api } from '../../services/api';
import { useGestureXStore } from '../../store/useGestureXStore';
import { CameraViewport } from '../../components/camera/CameraViewport';
import { ModuleHeader } from '../../components/modules/ModuleHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { GlassCard } from '../../components/ui/GlassCard';

export const PresentationPage: React.FC = () => {
  const { lastModuleResult, settings, paired, addToast, setPairingModalOpen } = useGestureXStore();
  const [shortcuts, setShortcuts] = useState({
    next_slide_key: 'right',
    prev_slide_key: 'left',
    start_key: 'f5',
    pause_key: 'b',
  });

  useEffect(() => {
    if (settings?.presentation_shortcuts) setShortcuts(settings.presentation_shortcuts);
  }, [settings]);

  const isMine = lastModuleResult?.module === 'presentation';
  const laserActive = Boolean(isMine && lastModuleResult?.laser_active);
  const laserPt = (isMine ? lastModuleResult?.laser_point : null) as { x: number; y: number } | null;

  const handleSave = async () => {
    if (!paired) {
      setPairingModalOpen(true);
      return;
    }
    try {
      await api.updatePresentationShortcuts(shortcuts);
      addToast({ kind: 'success', title: 'Shortcuts Saved' });
    } catch (err) {
      addToast({ kind: 'error', title: 'Save Failed', message: err instanceof Error ? err.message : '' });
    }
  };

  return (
    <div>
      <ModuleHeader moduleId="presentation" />
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <div className="relative">
            <CameraViewport compact mode="annotated" />
            {laserActive && laserPt && (
              <div
                className="pointer-events-none absolute h-5 w-5 -ml-2.5 -mt-2.5 rounded-full bg-red-500 shadow-[0_0_24px_rgba(239,68,68,1)]"
                style={{ left: `${laserPt.x * 100}%`, top: `${laserPt.y * 100}%` }}
              />
            )}
          </div>
          <GlassCard className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Presentation className="h-5 w-5 text-purple-400" />
              <div>
                <div className="text-xs text-slate-400">Presentation State</div>
                <div className="text-sm font-semibold text-white">
                  {isMine ? String(lastModuleResult?.message || lastModuleResult?.action || 'Active') : 'Standing by'}
                </div>
              </div>
            </div>
            <Badge tone={laserActive ? 'red' : 'slate'}>{laserActive ? 'LASER ON' : 'LASER OFF'}</Badge>
          </GlassCard>
        </div>

        <GlassCard className="space-y-4">
          <h2 className="font-display font-semibold text-white">Configurable Shortcuts</h2>
          <div className="space-y-3 text-xs">
            {[
              ['next_slide_key', 'Swipe Right (Next Slide)'],
              ['prev_slide_key', 'Swipe Left (Previous Slide)'],
              ['start_key', 'Open Palm (Start Slideshow)'],
              ['pause_key', 'Fist (Pause / Blank)'],
            ].map(([key, label]) => (
              <label key={key} className="block space-y-1">
                <span className="text-slate-400">{label}</span>
                <input
                  value={shortcuts[key as keyof typeof shortcuts]}
                  onChange={(e) => setShortcuts((s) => ({ ...s, [key]: e.target.value }))}
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 font-mono text-white"
                />
              </label>
            ))}
          </div>
          <Button size="sm" onClick={handleSave} className="w-full">
            <Save className="h-3.5 w-3.5" /> Save Shortcuts
          </Button>
        </GlassCard>
      </div>
    </div>
  );
};
