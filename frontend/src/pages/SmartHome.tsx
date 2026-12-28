import React, { useEffect, useState } from 'react';
import { AlertTriangle, Flame, Home, OctagonAlert, RefreshCw, ShieldAlert } from 'lucide-react';
import { api } from '../services/api';
import { useGestureXStore } from '../store/useGestureXStore';
import { formatTimeShort } from '../utils/format';
import { ModuleHeader } from '../components/modules/ModuleHeader';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { GlassCard } from '../components/ui/GlassCard';
import type { SmartHomeStatus } from '../types/protocol';

const STATUS_TONE: Record<SmartHomeStatus, 'green' | 'amber' | 'red' | 'slate' | 'cyan'> = {
  CONNECTED: 'green',
  ACKNOWLEDGED: 'green',
  COMMAND_PENDING: 'amber',
  FAILED: 'red',
  DISCONNECTED: 'slate',
};

const DEVICES: Array<{ id: 'light' | 'fan' | 'motor' | 'exhaust_fan'; label: string; gesture: string; highRisk?: boolean }> = [
  { id: 'light', label: 'Main Light', gesture: 'One Finger' },
  { id: 'fan', label: 'Ceiling Fan', gesture: 'Two Fingers' },
  { id: 'motor', label: 'Water Motor', gesture: 'Three Fingers', highRisk: true },
  { id: 'exhaust_fan', label: 'Exhaust Fan', gesture: 'Four Fingers' },
];

export const SmartHome: React.FC = () => {
  const { smartHome, settings, paired, setSmartHome, addToast, setPairingModalOpen } = useGestureXStore();
  const [probing, setProbing] = useState(false);
  const [confirmMotor, setConfirmMotor] = useState<{ device: 'motor'; action: 'on' | 'toggle' } | null>(null);
  const customNames = settings?.smart_home?.device_names || {};

  const probe = async () => {
    if (!paired) {
      setPairingModalOpen(true);
      return;
    }
    setProbing(true);
    try {
      const s = await api.smartHomeStatus(true);
      setSmartHome(s);
    } catch (err) {
      addToast({ kind: 'error', title: 'ESP32 Probe Failed', message: err instanceof Error ? err.message : '' });
    } finally {
      setProbing(false);
    }
  };

  useEffect(() => {
    if (!paired) return;
    api.smartHomeStatus(false).then(setSmartHome).catch(() => {});
  }, [paired, setSmartHome]);

  const sendCommand = async (
    device: 'light' | 'fan' | 'motor' | 'exhaust_fan' | 'emergency_all',
    action: 'on' | 'off' | 'toggle' | 'emergency_off',
    confirm = false,
  ) => {
    if (!paired) {
      setPairingModalOpen(true);
      return;
    }
    if (device === 'motor' && (action === 'on' || action === 'toggle') && !confirm) {
      setConfirmMotor({ device: 'motor', action });
      return;
    }
    try {
      await api.smartHomeCommand({ device, action, confirm });
      const s = await api.smartHomeStatus(false);
      setSmartHome(s);
      addToast({ kind: 'success', title: `Acknowledged: ${device} → ${action.toUpperCase()}` });
    } catch (err) {
      const s = await api.smartHomeStatus(false).catch(() => null);
      if (s) setSmartHome(s);
      addToast({
        kind: 'error',
        title: `Command Failed (${device})`,
        message: err instanceof Error ? err.message : 'Not acknowledged by ESP32.',
      });
    }
  };

  const connStatus: SmartHomeStatus = smartHome?.connection_status ?? 'DISCONNECTED';

  return (
    <div>
      <ModuleHeader
        moduleId="smart_home"
        extra={
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={probe} disabled={probing}>
              <RefreshCw className={`h-3.5 w-3.5 ${probing ? 'animate-spin' : ''}`} /> Diagnostics
            </Button>
            <Button variant="danger" size="sm" onClick={() => sendCommand('emergency_all', 'emergency_off', true)}>
              <OctagonAlert className="h-3.5 w-3.5" /> Emergency OFF
            </Button>
          </div>
        }
      />

      {/* Safety Interlock Banners */}
      {smartHome?.gas_emergency && (
        <div className="mb-5 rounded-2xl border border-red-500/60 bg-red-500/20 p-4 flex items-start gap-3">
          <Flame className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-red-200">GAS EMERGENCY INTERLOCK ACTIVE</div>
            <p className="text-xs text-red-100/90 mt-0.5">
              All ON/toggle commands are blocked. Gestures cannot override hardware gas safety interlocks.
            </p>
          </div>
        </div>
      )}
      {smartHome?.physical_override && (
        <div className="mb-5 rounded-2xl border border-amber-400/60 bg-amber-500/15 p-4 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-100">
            Physical override switch is active on the ESP32 controller. Remote gesture commands are blocked.
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          {/* Connection status card */}
          <GlassCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center">
                <Home className="h-5 w-5 text-emerald-300" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display font-semibold text-white">ESP32 Controller</span>
                  <Badge tone={STATUS_TONE[connStatus]}>{connStatus}</Badge>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {smartHome?.base_url
                    ? `${smartHome.protocol.toUpperCase()} • ${smartHome.base_url}`
                    : 'Not configured — set ESP32 URL in Settings.'}
                </p>
                {smartHome?.last_error && (
                  <p className="text-xs text-amber-300 mt-1 flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {smartHome.last_error}
                  </p>
                )}
              </div>
            </div>
            <div className="text-right text-xs text-slate-400">
              <div>Last Cmd Status</div>
              <Badge tone={STATUS_TONE[smartHome?.last_command_status ?? 'DISCONNECTED']} className="mt-1">
                {smartHome?.last_command_status ?? 'DISCONNECTED'}
              </Badge>
            </div>
          </GlassCard>

          {/* Device cards */}
          <div className="grid sm:grid-cols-2 gap-4">
            {DEVICES.map((d) => {
              const stateVal = smartHome?.devices?.[d.id];
              const isOn = stateVal === true || stateVal === 'on' || stateVal === 'ON';
              const unknown = stateVal == null;
              return (
                <GlassCard key={d.id}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display font-semibold text-white">{customNames[d.id] || d.label}</h3>
                        {d.highRisk && <Badge tone="amber">Confirm ON</Badge>}
                      </div>
                      <div className="text-xs text-slate-400 mt-1">Gesture: {d.gesture}</div>
                    </div>
                    <Badge tone={unknown ? 'slate' : isOn ? 'green' : 'slate'}>
                      {unknown ? 'UNKNOWN' : isOn ? 'ON' : 'OFF'}
                    </Badge>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button size="sm" variant="primary" className="flex-1" onClick={() => sendCommand(d.id, 'on')}>
                      Turn ON
                    </Button>
                    <Button size="sm" variant="secondary" className="flex-1" onClick={() => sendCommand(d.id, 'off')}>
                      Turn OFF
                    </Button>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </div>

        {/* Command History */}
        <GlassCard className="flex flex-col">
          <h2 className="font-display font-semibold text-white mb-3">Command History</h2>
          <div className="space-y-2 max-h-[420px] overflow-y-auto flex-1">
            {(smartHome?.history?.length ?? 0) > 0 ? (
              smartHome!.history.map((item) => (
                <div key={item.command_id} className="rounded-xl bg-white/[0.03] border border-white/10 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-white">
                      {item.device} → {item.action.toUpperCase()}
                    </span>
                    <Badge tone={STATUS_TONE[item.status]}>{item.status}</Badge>
                  </div>
                  <p className="text-slate-400 mt-1">{item.message}</p>
                  <div className="text-[10px] text-slate-500 mt-1">
                    {item.source} • {formatTimeShort(item.timestamp)}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 text-center py-10">
                No commands sent yet. Configure your ESP32 HTTP endpoint in Settings.
              </p>
            )}
          </div>
        </GlassCard>
      </div>

      <ConfirmDialog
        open={Boolean(confirmMotor)}
        title="Confirm High-Risk Device Activation"
        description="You are about to turn ON the Water Motor. Confirm that the area is safe and no interlock condition is present."
        confirmLabel="Confirm Turn ON"
        onConfirm={() => {
          const pending = confirmMotor;
          setConfirmMotor(null);
          if (pending) void sendCommand(pending.device, pending.action, true);
        }}
        onCancel={() => setConfirmMotor(null)}
      />
    </div>
  );
};
