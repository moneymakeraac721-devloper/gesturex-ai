import React from 'react';
import { Power, PowerOff, ShieldAlert } from 'lucide-react';
import { api } from '../../services/api';
import { useGestureXStore } from '../../store/useGestureXStore';
import { MODULE_BY_ID } from '../../types/modules';
import type { ModuleId } from '../../types/protocol';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface ModuleHeaderProps {
  moduleId: ModuleId;
  extra?: React.ReactNode;
}

export const ModuleHeader: React.FC<ModuleHeaderProps> = ({ moduleId, extra }) => {
  const { activeModule, armed, paired, setActiveModule, setPairingModalOpen, addToast } = useGestureXStore();
  const meta = MODULE_BY_ID[moduleId];
  const isActive = activeModule === moduleId;

  const handleToggle = async () => {
    if (!paired) {
      setPairingModalOpen(true);
      return;
    }
    try {
      if (isActive) {
        await api.deactivateModule();
        setActiveModule(null);
        addToast({ kind: 'info', title: `${meta.shortName} Deactivated` });
      } else {
        await api.activateModule(moduleId);
        setActiveModule(moduleId);
        addToast({ kind: 'success', title: `${meta.shortName} Activated`, message: 'Single active module switched cleanly.' });
      }
    } catch (err) {
      addToast({ kind: 'error', title: 'Module Switch Failed', message: err instanceof Error ? err.message : '' });
    }
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <div className="flex items-center gap-2.5 mb-1">
          <span className="font-mono text-xs text-cyan-400">MODULE {meta.number}</span>
          <Badge tone={isActive ? 'green' : 'slate'}>{isActive ? 'ACTIVE' : 'STANDBY'}</Badge>
          {meta.requiresArm && (
            <Badge tone={armed ? 'amber' : 'slate'}>
              <ShieldAlert className="h-3 w-3" />
              {armed ? 'ARMED' : 'DISARMED'}
            </Badge>
          )}
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">{meta.name}</h1>
        <p className="text-sm text-slate-400 mt-1">{meta.description}</p>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {extra}
        <Button variant={isActive ? 'danger' : 'primary'} onClick={handleToggle}>
          {isActive ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />}
          {isActive ? 'Deactivate' : 'Activate Module'}
        </Button>
      </div>
    </div>
  );
};
