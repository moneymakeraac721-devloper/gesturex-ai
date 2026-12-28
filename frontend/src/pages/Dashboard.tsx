import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Camera,
  Cpu,
  Gauge,
  Hand,
  KeyRound,
  Layers,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../services/api';
import { useGestureXStore } from '../store/useGestureXStore';
import { MODULE_BY_ID, MODULE_CATALOG } from '../types/modules';
import { formatGestureLabel, formatTimeShort } from '../utils/format';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';

export const Dashboard: React.FC = () => {
  const {
    engineReachable,
    paired,
    wsConnected,
    camera,
    hands,
    currentGesture,
    fps,
    activeModule,
    armed,
    analytics,
    gestureHistory,
    setAnalytics,
    setPairingModalOpen,
  } = useGestureXStore();

  useEffect(() => {
    if (!paired) return;
    let alive = true;
    const refresh = () => {
      api.analytics().then((a) => alive && setAnalytics(a)).catch(() => {});
    };
    refresh();
    const id = window.setInterval(refresh, 5000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [paired, setAnalytics]);

  const activeInfo = activeModule ? MODULE_BY_ID[activeModule] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Control Center</h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time telemetry from your local GestureX AI computer vision engine.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {!paired && (
            <Button variant="outline" onClick={() => setPairingModalOpen(true)}>
              <KeyRound className="h-4 w-4" /> Pair Local Engine
            </Button>
          )}
          <Link to="/live-studio">
            <Button>
              <Camera className="h-4 w-4" /> Open Live Studio
            </Button>
          </Link>
        </div>
      </div>

      {/* Onboarding banner when disconnected/unpaired */}
      {!paired && (
        <GlassCard glow className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-cyan-400/30">
          <div>
            <h2 className="font-display font-semibold text-white">
              {engineReachable ? 'Local engine detected — pairing required' : 'Local Python engine is not connected'}
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              Start the engine locally (<code className="text-cyan-300">python backend/run.py</code> or{' '}
              <code className="text-cyan-300">scripts/start_windows.bat</code>), then pair using the 6-character code printed
              in its console. Until paired, all live metrics remain unavailable rather than simulated.
            </p>
          </div>
          <Button onClick={() => setPairingModalOpen(true)} className="shrink-0">
            <KeyRound className="h-4 w-4" /> Pair Now
          </Button>
        </GlassCard>
      )}

      {/* 8 Real Status Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassCard>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Engine Status</span>
            <Cpu className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-display text-xl font-bold text-white">
            {wsConnected ? 'Connected' : engineReachable ? 'Unpaired' : 'Offline'}
          </div>
          <div className="mt-2">
            <Badge tone={wsConnected ? 'green' : engineReachable ? 'amber' : 'red'}>
              {wsConnected ? 'Authenticated WS' : engineReachable ? 'Awaiting Pairing' : 'Unreachable'}
            </Badge>
          </div>
        </GlassCard>

        <GlassCard>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Camera Status</span>
            <Camera className="h-4 w-4 text-purple-400" />
          </div>
          <div className="mt-2 font-display text-xl font-bold text-white capitalize">
            {paired ? camera?.state || 'Unavailable' : 'Disconnected'}
          </div>
          <div className="mt-2 text-xs text-slate-400 truncate">
            {paired
              ? camera?.model_status === 'model_missing'
                ? 'Model file missing'
                : camera?.error || (camera ? `${camera.width}x${camera.height}` : 'Not started')
              : 'Pair engine to inspect webcam'}
          </div>
        </GlassCard>

        <GlassCard>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Hand Count</span>
            <Hand className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-display text-xl font-bold text-white">
            {wsConnected && camera?.state === 'active' ? hands.length : '—'}
          </div>
          <div className="mt-2 text-xs text-slate-400">
            {wsConnected && camera?.state === 'active'
              ? hands.length > 0
                ? hands.map((h) => `${h.handedness} (${Math.round(h.score * 100)}%)`).join(', ')
                : 'No hands in frame'
              : 'Unavailable'}
          </div>
        </GlassCard>

        <GlassCard>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Current Gesture</span>
            <Activity className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-display text-xl font-bold text-white truncate">
            {wsConnected && camera?.state === 'active' ? formatGestureLabel(currentGesture.name) : '—'}
          </div>
          <div className="mt-2">
            <Badge tone={currentGesture.state === 'EXECUTED' ? 'green' : currentGesture.state === 'STABLE' ? 'cyan' : 'slate'}>
              {wsConnected && camera?.state === 'active' ? currentGesture.state : 'UNAVAILABLE'}
            </Badge>
          </div>
        </GlassCard>

        <GlassCard>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Processing FPS</span>
            <Gauge className="h-4 w-4 text-blue-400" />
          </div>
          <div className="mt-2 font-display text-xl font-bold text-white">
            {wsConnected && camera?.state === 'active' ? `${fps.toFixed(1)} FPS` : '—'}
          </div>
          <div className="mt-2 text-xs text-slate-400">
            {analytics?.average_fps != null ? `Session avg: ${analytics.average_fps} FPS` : 'Measured during live capture'}
          </div>
        </GlassCard>

        <GlassCard>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Sessions</span>
            <Layers className="h-4 w-4 text-purple-400" />
          </div>
          <div className="mt-2 font-display text-xl font-bold text-white">
            {paired && analytics ? analytics.total_sessions : '—'}
          </div>
          <div className="mt-2 text-xs text-slate-400">
            {paired && analytics ? `${analytics.total_gesture_events} gesture events recorded` : 'Requires paired engine'}
          </div>
        </GlassCard>

        <GlassCard>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Module</span>
            <Cpu className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-display text-xl font-bold text-white truncate">
            {activeInfo ? activeInfo.shortName : 'None'}
          </div>
          <div className="mt-2 text-xs text-slate-400">Single-module command routing</div>
        </GlassCard>

        <GlassCard>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Safety State</span>
            {armed ? <ShieldAlert className="h-4 w-4 text-amber-400" /> : <ShieldCheck className="h-4 w-4 text-emerald-400" />}
          </div>
          <div className="mt-2 font-display text-xl font-bold text-white">{armed ? 'ARMED' : 'DISARMED'}</div>
          <div className="mt-2 text-xs text-slate-400">Emergency stop: Ctrl+Shift+X</div>
        </GlassCard>
      </div>

      {/* Quick Launch + Recent Activity */}
      <div className="grid lg:grid-cols-3 gap-6">
        <GlassCard className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-white">All 10 Modules</h2>
            <span className="text-xs text-slate-400">Click to open workspace</span>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {MODULE_CATALOG.map((mod) => {
              const isAct = activeModule === mod.id;
              return (
                <Link
                  key={mod.id}
                  to={mod.route}
                  className="rounded-xl border border-white/10 bg-white/[0.03] hover:border-cyan-400/40 p-3.5 transition flex items-start justify-between gap-3 group"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-cyan-400">{mod.number}</span>
                      <span className="font-semibold text-sm text-white truncate">{mod.name}</span>
                      {isAct && <Badge tone="green">ACTIVE</Badge>}
                    </div>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-1">{mod.description}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-500 group-hover:text-cyan-300 shrink-0 mt-0.5" />
                </Link>
              );
            })}
          </div>
        </GlassCard>

        <GlassCard className="flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-white">Recent Activity</h2>
            <Link to="/analytics" className="text-xs text-cyan-300 hover:text-cyan-200">View Analytics</Link>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto max-h-[380px]">
            {gestureHistory.length > 0 ? (
              gestureHistory.slice(0, 14).map((ev) => (
                <div key={ev.id} className="rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2 text-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-white truncate">{formatGestureLabel(ev.gesture)}</div>
                    <div className="text-[11px] text-slate-400">
                      {ev.module || 'no module'} • {ev.hand} • {ev.state}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-cyan-300">{Math.round(ev.confidence * 100)}%</div>
                    <div className="text-[10px] text-slate-500">{formatTimeShort(ev.timestamp)}</div>
                  </div>
                </div>
              ))
            ) : (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center text-xs text-slate-400 px-4">
                <Activity className="h-8 w-8 text-slate-600 mb-2" />
                No real gesture events recorded yet. Start the camera in Live Studio to populate live telemetry.
              </div>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
