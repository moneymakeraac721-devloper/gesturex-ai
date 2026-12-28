import React, { useEffect } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useGestureXStore } from '../store/useGestureXStore';
import { formatDuration } from '../utils/format';
import { Button } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';

const PIE_COLORS = ['#22d3ee', '#3b82f6', '#a855f7', '#34d399', '#f472b6', '#fbbf24', '#818cf8'];

export const Analytics: React.FC = () => {
  const { analytics, paired, setAnalytics, addToast, setPairingModalOpen } = useGestureXStore();

  const refresh = async () => {
    if (!paired) {
      setPairingModalOpen(true);
      return;
    }
    try {
      const data = await api.analytics();
      setAnalytics(data);
    } catch (err) {
      addToast({ kind: 'error', title: 'Analytics Error', message: err instanceof Error ? err.message : '' });
    }
  };

  useEffect(() => {
    if (!paired) return;
    void refresh();
    const id = window.setInterval(refresh, 5000);
    return () => window.clearInterval(id);
  }, [paired]);

  const handleClear = async () => {
    try {
      await api.clearAnalytics();
      await refresh();
      addToast({ kind: 'info', title: 'Analytics Cleared' });
    } catch (err) {
      addToast({ kind: 'error', title: 'Clear Failed', message: err instanceof Error ? err.message : '' });
    }
  };

  const hasData =
    analytics &&
    (analytics.total_gesture_events > 0 ||
      analytics.commands_succeeded > 0 ||
      analytics.commands_failed > 0 ||
      analytics.fps_history.length > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Analytics</h1>
          <p className="text-sm text-slate-400 mt-1">
            Real measured performance, gesture distributions, and command outcomes — zero fabricated data.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={refresh}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
          {paired && (
            <Button variant="ghost" size="sm" onClick={handleClear}>
              <Trash2 className="h-3.5 w-3.5" /> Clear History
            </Button>
          )}
        </div>
      </div>

      {/* Summary KPI cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassCard>
          <div className="text-xs text-slate-400">Total Gesture Events</div>
          <div className="mt-1 font-display text-2xl font-bold text-white">
            {analytics ? analytics.total_gesture_events : '—'}
          </div>
        </GlassCard>
        <GlassCard>
          <div className="text-xs text-slate-400">Command Success Rate</div>
          <div className="mt-1 font-display text-2xl font-bold text-emerald-300">
            {analytics?.command_success_rate != null ? `${analytics.command_success_rate}%` : '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {analytics ? `${analytics.commands_succeeded} ok / ${analytics.commands_failed} failed` : 'No data'}
          </div>
        </GlassCard>
        <GlassCard>
          <div className="text-xs text-slate-400">Average FPS</div>
          <div className="mt-1 font-display text-2xl font-bold text-cyan-300">
            {analytics?.average_fps != null ? `${analytics.average_fps} FPS` : '—'}
          </div>
        </GlassCard>
        <GlassCard>
          <div className="text-xs text-slate-400">Session Duration</div>
          <div className="mt-1 font-display text-2xl font-bold text-white">
            {analytics ? formatDuration(analytics.session_duration_seconds) : '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {analytics ? `${analytics.total_sessions} total sessions` : 'Pair engine to track'}
          </div>
        </GlassCard>
      </div>

      {!paired || !hasData ? (
        <GlassCard className="py-16 text-center">
          <Activity className="h-10 w-10 text-slate-600 mx-auto mb-3" />
          <h2 className="font-display text-lg font-semibold text-white">No Real Session Data Yet</h2>
          <p className="text-sm text-slate-400 mt-2 max-w-md mx-auto">
            {paired
              ? 'Start the camera and activate a module to capture genuine FPS samples, gesture counts, and command outcomes.'
              : 'Pair with your local Python engine to view real analytics recorded during your sessions.'}
          </p>
        </GlassCard>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <GlassCard>
            <h2 className="font-display font-semibold text-white mb-4">Module Usage</h2>
            <div className="h-64">
              {analytics.module_usage.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.module_usage}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ background: '#0b1124', border: '1px solid rgba(255,255,255,0.15)' }} />
                    <Bar dataKey="count" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">No module events yet</div>
              )}
            </div>
          </GlassCard>

          <GlassCard>
            <h2 className="font-display font-semibold text-white mb-4">Gesture Distribution</h2>
            <div className="h-64">
              {analytics.gesture_distribution.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.gesture_distribution}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={88}
                      label={({ name }) => name}
                    >
                      {analytics.gesture_distribution.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: '#0b1124', border: '1px solid rgba(255,255,255,0.15)' }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">No gestures recorded yet</div>
              )}
            </div>
          </GlassCard>

          <GlassCard>
            <h2 className="font-display font-semibold text-white mb-4">Measured FPS History</h2>
            <div className="h-64">
              {analytics.fps_history.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.fps_history}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="timestamp" hide />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ background: '#0b1124', border: '1px solid rgba(255,255,255,0.15)' }} />
                    <Line type="monotone" dataKey="fps" stroke="#a855f7" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">Start camera to measure FPS</div>
              )}
            </div>
          </GlassCard>

          <GlassCard>
            <h2 className="font-display font-semibold text-white mb-4">Session Activity</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.sessions}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="started_at" hide />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ background: '#0b1124', border: '1px solid rgba(255,255,255,0.15)' }} />
                  <Bar dataKey="events" name="Gestures" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="commands_ok" name="Cmd OK" fill="#34d399" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="commands_failed" name="Cmd Failed" fill="#f87171" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
};
