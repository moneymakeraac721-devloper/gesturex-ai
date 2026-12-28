import React, { useState } from 'react';
import { Eye, Layers, ScanLine, Trash2 } from 'lucide-react';
import { useGestureXStore } from '../store/useGestureXStore';
import { formatGestureLabel, formatTimeShort } from '../utils/format';
import { CameraViewport } from '../components/camera/CameraViewport';
import { FingerStatusBar } from '../components/gestures/FingerStatusBar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';

export const LiveStudio: React.FC = () => {
  const [mode, setMode] = useState<'raw' | 'annotated' | 'landmarks'>('annotated');
  const { hands, currentGesture, fps, activeModule, gestureHistory, clearGestureHistory, camera } =
    useGestureXStore();

  const primaryHand = hands[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Live Studio</h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time webcam feed, 21-point MediaPipe landmark inspector, and gesture recognition state machine.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/10 bg-white/5 p-1 gap-1 self-start">
          {[
            { id: 'raw', label: 'Raw', icon: Eye },
            { id: 'annotated', label: 'Annotated', icon: Layers },
            { id: 'landmarks', label: 'Landmarks', icon: ScanLine },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id as 'raw' | 'annotated' | 'landmarks')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                mode === id ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/30' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-5">
          <CameraViewport mode={mode} showControls />

          <GlassCard>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-white text-sm">Five-Finger State Monitor</h2>
              <Badge tone={primaryHand ? 'cyan' : 'slate'}>
                {primaryHand ? `${primaryHand.handedness.toUpperCase()} HAND` : 'NO HAND'}
              </Badge>
            </div>
            <FingerStatusBar hand={primaryHand} />
          </GlassCard>
        </div>

        <div className="space-y-5">
          <GlassCard>
            <h2 className="font-display font-semibold text-white mb-4">Tracking Telemetry</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Active Gesture</span>
                <span className="font-semibold text-cyan-300">{formatGestureLabel(currentGesture.name)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">State Machine</span>
                <Badge tone={currentGesture.state === 'EXECUTED' ? 'green' : 'purple'}>{currentGesture.state}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Confidence</span>
                <span className="font-mono text-white">{Math.round(currentGesture.confidence * 100)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Measured FPS</span>
                <span className="font-mono text-white">{camera?.state === 'active' ? fps.toFixed(1) : '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Hands Detected</span>
                <span className="font-mono text-white">{hands.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Active Module</span>
                <span className="font-mono text-xs text-slate-200">{activeModule || 'none'}</span>
              </div>
            </div>
          </GlassCard>

          <GlassCard>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-white text-sm">Landmark Inspector (0–20)</h2>
              <span className="text-[11px] font-mono text-slate-400">
                {primaryHand ? 'Normalized x, y, z' : 'No hand'}
              </span>
            </div>
            <div className="max-h-48 overflow-y-auto rounded-xl bg-space-950/70 border border-white/10 p-2 font-mono text-[11px]">
              {primaryHand ? (
                <div className="grid grid-cols-1 gap-1">
                  {primaryHand.landmarks.map((lm, i) => (
                    <div key={i} className="flex justify-between text-slate-300 px-1.5 py-0.5 rounded hover:bg-white/5">
                      <span className="text-cyan-400">#{String(i).padStart(2, '0')}</span>
                      <span>
                        x:{lm.x.toFixed(3)} y:{lm.y.toFixed(3)} z:{lm.z.toFixed(3)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center text-slate-500 py-8">Place your hand in view to inspect coordinates</div>
              )}
            </div>
          </GlassCard>

          <GlassCard>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-white text-sm">Gesture History</h2>
              <Button variant="ghost" size="sm" onClick={clearGestureHistory}>
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </Button>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {gestureHistory.slice(0, 12).map((h) => (
                <div key={h.id} className="flex items-center justify-between text-xs px-2 py-1.5 rounded-lg bg-white/[0.03]">
                  <span className="text-white">{formatGestureLabel(h.gesture)}</span>
                  <span className="font-mono text-slate-400">{h.state} • {formatTimeShort(h.timestamp)}</span>
                </div>
              ))}
              {gestureHistory.length === 0 && (
                <p className="text-xs text-slate-500 text-center py-4">No gesture transitions yet.</p>
              )}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};
