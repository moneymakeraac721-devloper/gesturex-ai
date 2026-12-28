import { useEffect } from 'react';
import { api } from '../services/api';
import { useGestureXStore } from '../store/useGestureXStore';

/**
 * Global keyboard emergency stop: Ctrl + Shift + X
 */
export function useEmergencyShortcut() {
  useEffect(() => {
    const handler = async (ev: KeyboardEvent) => {
      if (ev.ctrlKey && ev.shiftKey && ev.key.toLowerCase() === 'x') {
        ev.preventDefault();
        const store = useGestureXStore.getState();
        store.setArmed(false);
        store.setEmergencyStopped(true);
        store.setActiveModule(null);
        if (store.paired) {
          try {
            await api.emergencyStop();
          } catch {
            store.addToast({
              kind: 'error',
              title: 'Local Emergency Stop Active',
              message: 'Disarmed UI locally (engine unreachable).',
            });
            return;
          }
        }
        store.addToast({
          kind: 'error',
          title: 'Emergency Stop (Ctrl+Shift+X)',
          message: 'All automation disarmed and module deactivated.',
        });
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}
