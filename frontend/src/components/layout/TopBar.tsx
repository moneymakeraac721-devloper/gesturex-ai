import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  KeyRound,
  Menu,
  OctagonAlert,
  Settings,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import { api } from '../../services/api';
import { useGestureXStore } from '../../store/useGestureXStore';
import { MODULE_BY_ID } from '../../types/modules';
import { Badge, StatusDot } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileMenu }) => {
  const {
    engineReachable,
    paired,
    wsConnected,
    wsReconnecting,
    camera,
    armed,
    activeModule,
    setArmed,
    setEmergencyStopped,
    setActiveModule,
    setPairingModalOpen,
    addToast,
  } = useGestureXStore();

  const [armDialogOpen, setArmDialogOpen] = useState(false);

  const handleEmergencyStop = async () => {
    setArmed(false);
    setEmergencyStopped(true);
    setActiveModule(null);
    if (paired) {
      try {
        await api.emergencyStop();
      } catch (err) {
        addToast({
          kind: 'error',
          title: 'Emergency Stop (Local)',
          message: err instanceof Error ? err.message : 'Engine unreachable; disarmed locally.',
        });
        return;
      }
    }
    addToast({
      kind: 'error',
      title: 'Emergency Stop Activated',
      message: 'All desktop & hardware automation disarmed.',
    });
  };

  const handleToggleArm = async (nextArmed: boolean) => {
    if (!paired) {
      setPairingModalOpen(true);
      return;
    }
    if (nextArmed) {
      setArmDialogOpen(true);
      return;
    }
    try {
      await api.setArmed(false, false);
      setArmed(false);
      addToast({ kind: 'info', title: 'Automation Disarmed', message: 'OS/hardware commands paused.' });
    } catch (err) {
      addToast({ kind: 'error', title: 'Disarm Failed', message: err instanceof Error ? err.message : '' });
    }
  };

  const confirmArm = async () => {
    setArmDialogOpen(false);
    try {
      await api.setArmed(true, true);
      setArmed(true);
      setEmergencyStopped(false);
      addToast({
        kind: 'warning',
        title: 'Automation ARMED',
        message: 'Press Ctrl+Shift+X anytime for instant emergency stop.',
      });
    } catch (err) {
      addToast({ kind: 'error', title: 'Arm Failed', message: err instanceof Error ? err.message : '' });
    }
  };

  const activeInfo = activeModule ? MODULE_BY_ID[activeModule] : null;
  const cameraActive = camera?.state === 'active';

  return (
    <>
      <header className="h-16 sticky top-0 z-20 glass-panel border-b border-white/10 px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-lg text-slate-300 hover:bg-white/10"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setPairingModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs hover:border-cyan-400/40 transition"
          >
            <StatusDot
              active={wsConnected}
              warn={engineReachable && !wsConnected}
              danger={!engineReachable && wsReconnecting}
            />
            <span className="font-medium text-slate-200 hidden sm:inline">
              {wsConnected
                ? 'Engine Connected'
                : paired && wsReconnecting
                  ? 'Reconnecting...'
                  : engineReachable
                    ? 'Engine Unpaired'
                    : 'Engine Offline'}
            </span>
            {!paired && <KeyRound className="h-3 w-3 text-cyan-300" />}
          </button>

          <div className="hidden md:flex items-center gap-1.5">
            <Badge tone={cameraActive ? 'green' : camera?.state === 'error' ? 'red' : 'slate'}>
              <Camera className="h-3 w-3" />
              {cameraActive ? `Cam ${camera?.fps?.toFixed(0) ?? 0} FPS` : camera?.state || 'Cam Off'}
            </Badge>
            {activeInfo ? (
              <Badge tone="cyan" className="max-w-[170px] truncate">
                {activeInfo.shortName}
              </Badge>
            ) : (
              <Badge tone="slate">No Active Module</Badge>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            size="sm"
            variant={armed ? 'outline' : 'secondary'}
            onClick={() => handleToggleArm(!armed)}
            className={armed ? 'border-amber-400/60 text-amber-300 hover:bg-amber-500/15' : ''}
            title="Toggle OS/hardware automation arming"
          >
            {armed ? <ShieldAlert className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{armed ? 'ARMED' : 'DISARMED'}</span>
          </Button>

          <Button
            size="sm"
            variant="danger"
            onClick={handleEmergencyStop}
            title="Emergency Stop (Ctrl+Shift+X)"
          >
            <OctagonAlert className="h-3.5 w-3.5" />
            <span className="hidden md:inline">STOP</span>
          </Button>

          <Link
            to="/settings"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition"
            aria-label="Settings"
          >
            <Settings className="h-4 w-4" />
          </Link>

          <div className="hidden sm:flex h-8 w-8 rounded-full bg-gradient-to-br from-cyan-500/30 to-purple-500/30 border border-white/15 items-center justify-center">
            <User className="h-4 w-4 text-slate-200" />
          </div>
        </div>
      </header>

      <ConfirmDialog
        open={armDialogOpen}
        title="Arm Desktop & Hardware Automation?"
        description="Arming allows the currently active module to move your mouse, adjust system volume, send allowlisted shortcuts, or transmit ESP32 commands. You can disarm instantly anytime with Ctrl+Shift+X or the red STOP button."
        confirmLabel="Yes, Arm Control"
        onConfirm={confirmArm}
        onCancel={() => setArmDialogOpen(false)}
      />
    </>
  );
};
