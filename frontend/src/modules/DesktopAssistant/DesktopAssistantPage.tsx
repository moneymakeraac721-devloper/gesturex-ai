import React, { useState } from 'react';
import { AppWindow, Globe, Music, ShieldCheck, Sun } from 'lucide-react';
import { api } from '../../services/api';
import { useGestureXStore } from '../../store/useGestureXStore';
import { formatTimeShort } from '../../utils/format';
import { ModuleHeader } from '../../components/modules/ModuleHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { GlassCard } from '../../components/ui/GlassCard';

interface AllowedAction {
  id: string;
  label: string;
  kind: string;
  sensitive: boolean;
}

export const DesktopAssistantPage: React.FC = () => {
  const { modules, paired, armed, addToast, setPairingModalOpen } = useGestureXStore();
  const [confirmAction, setConfirmAction] = useState<AllowedAction | null>(null);
  const [localHistory, setLocalHistory] = useState<
    Array<{ timestamp: string; label: string; ok: boolean; message: string }>
  >([]);

  const status = modules.find((m) => m.id === 'desktop_assistant');
  const brightnessAvailable = Boolean(status?.brightness_available);
  const brightnessLevel = status?.brightness_level as number | null | undefined;
  const actions: AllowedAction[] = (status?.allowed_actions as AllowedAction[]) || [
    { id: 'media_play_pause', label: 'Media Play / Pause', kind: 'media', sensitive: false },
    { id: 'media_next', label: 'Next Track', kind: 'media', sensitive: false },
    { id: 'media_prev', label: 'Previous Track', kind: 'media', sensitive: false },
    { id: 'browser_back', label: 'Browser Back', kind: 'browser', sensitive: false },
    { id: 'browser_forward', label: 'Browser Forward', kind: 'browser', sensitive: false },
    { id: 'browser_refresh', label: 'Browser Refresh', kind: 'browser', sensitive: false },
    { id: 'brightness_up', label: 'Brightness +10%', kind: 'brightness', sensitive: false },
    { id: 'brightness_down', label: 'Brightness -10%', kind: 'brightness', sensitive: false },
    { id: 'open_calculator', label: 'Open Calculator', kind: 'app', sensitive: false },
    { id: 'open_notepad', label: 'Open Notepad / Text Editor', kind: 'app', sensitive: false },
    { id: 'open_explorer', label: 'Open File Explorer', kind: 'app', sensitive: true },
    { id: 'open_browser', label: 'Open Default Web Browser', kind: 'app', sensitive: false },
  ];

  const runAction = async (act: AllowedAction, confirm = false) => {
    if (!paired) {
      setPairingModalOpen(true);
      return;
    }
    if (act.sensitive && !confirm) {
      setConfirmAction(act);
      return;
    }
    try {
      const res = await api.runDesktopAction(act.id, confirm);
      setLocalHistory((h) => [
        { timestamp: new Date().toISOString(), label: act.label, ok: res.ok, message: res.message },
        ...h.slice(0, 19),
      ]);
      addToast({ kind: res.ok ? 'success' : 'error', title: act.label, message: res.message });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Action rejected.';
      setLocalHistory((h) => [{ timestamp: new Date().toISOString(), label: act.label, ok: false, message: msg }, ...h.slice(0, 19)]);
      addToast({ kind: 'error', title: act.label, message: msg });
    }
  };

  const iconForKind = (kind: string) => {
    if (kind === 'media') return <Music className="h-4 w-4 text-cyan-400" />;
    if (kind === 'browser') return <Globe className="h-4 w-4 text-blue-400" />;
    if (kind === 'brightness') return <Sun className="h-4 w-4 text-amber-300" />;
    return <AppWindow className="h-4 w-4 text-purple-400" />;
  };

  return (
    <div>
      <ModuleHeader moduleId="desktop_assistant" />

      <div className="mb-5 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4 flex items-center justify-between gap-4 text-xs text-emerald-100">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-emerald-300 shrink-0" />
          <span>
            <strong>Allowlist Enforced:</strong> Only pre-approved shortcuts and applications below can run. Arbitrary
            terminal/shell commands are strictly disabled.
          </span>
        </div>
        <Badge tone={brightnessAvailable ? 'green' : 'slate'}>
          {brightnessAvailable ? `Brightness: ${brightnessLevel ?? '—'}%` : 'Brightness Unsupported'}
        </Badge>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 grid sm:grid-cols-2 gap-3">
          {actions.map((act) => (
            <GlassCard key={act.id} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  {iconForKind(act.kind)}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">{act.label}</div>
                  <div className="text-[11px] text-slate-400 capitalize flex items-center gap-1.5">
                    {act.kind}
                    {act.sensitive && <Badge tone="amber">Confirm</Badge>}
                  </div>
                </div>
              </div>
              <Button size="sm" variant={armed ? 'secondary' : 'ghost'} onClick={() => runAction(act)}>
                Run
              </Button>
            </GlassCard>
          ))}
        </div>

        <GlassCard>
          <h2 className="font-display font-semibold text-white mb-3">Action History</h2>
          <div className="space-y-2 max-h-[460px] overflow-y-auto">
            {localHistory.map((item, i) => (
              <div key={i} className="rounded-xl bg-white/[0.03] border border-white/10 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-white">{item.label}</span>
                  <Badge tone={item.ok ? 'green' : 'red'}>{item.ok ? 'OK' : 'BLOCKED'}</Badge>
                </div>
                <p className="text-slate-400 mt-1">{item.message}</p>
                <div className="text-[10px] text-slate-500 mt-1">{formatTimeShort(item.timestamp)}</div>
              </div>
            ))}
            {localHistory.length === 0 && (
              <p className="text-xs text-slate-500 text-center py-8">No assistant actions triggered yet.</p>
            )}
          </div>
        </GlassCard>
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={`Run "${confirmAction?.label}"?`}
        description="This action is marked sensitive. Confirm you want to launch it on your desktop."
        confirmLabel="Confirm & Run"
        onConfirm={() => {
          const act = confirmAction;
          setConfirmAction(null);
          if (act) void runAction(act, true);
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};
