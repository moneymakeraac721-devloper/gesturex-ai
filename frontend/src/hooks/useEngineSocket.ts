import { useEffect, useRef } from 'react';
import { api } from '../services/api';
import { getWsUrl } from '../services/config';
import { registerEngineSocket } from '../services/wsBridge';
import { useGestureXStore } from '../store/useGestureXStore';
import type { CameraStatus, GestureEvent, HandData, ModuleId, SmartHomeState } from '../types/protocol';

export function useEngineSocket() {
  const token = useGestureXStore((s) => s.token);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<number | null>(null);
  const stoppedRef = useRef(false);

  // Poll /api/health lightly to detect local engine reachability honestly
  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      try {
        await api.health();
        if (active) useGestureXStore.getState().setEngineReachable(true);
      } catch {
        if (active) useGestureXStore.getState().setEngineReachable(false);
      }
    };
    void checkHealth();
    const id = window.setInterval(checkHealth, 6000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  // Connect authenticated WebSocket whenever a pairing token exists
  useEffect(() => {
    stoppedRef.current = false;
    if (!token) {
      wsRef.current?.close();
      wsRef.current = null;
      useGestureXStore.getState().setWsStatus(false, false);
      return;
    }

    let retryDelay = 1200;

    const connect = () => {
      if (stoppedRef.current) return;
      const ws = new WebSocket(getWsUrl(token));
      wsRef.current = ws;

      ws.onopen = () => {
        retryDelay = 1200;
        registerEngineSocket(ws);
        useGestureXStore.getState().setWsStatus(true, false);
        useGestureXStore.getState().setEngineReachable(true);
        // Fetch initial snapshots
        void Promise.allSettled([
          api.listModules().then((r) => {
            useGestureXStore.getState().setModules(r.modules);
            useGestureXStore.getState().setActiveModule(r.active_module);
            useGestureXStore.getState().setArmed(r.armed);
          }),
          api.cameraStatus().then((c) => useGestureXStore.getState().setCamera(c)),
          api.getSettings().then((s) => useGestureXStore.getState().setSettings(s)),
          api.smartHomeStatus(false).then((sh) => useGestureXStore.getState().setSmartHome(sh)),
          api.analytics().then((a) => useGestureXStore.getState().setAnalytics(a)),
        ]);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as Record<string, unknown>;
          const store = useGestureXStore.getState();
          switch (msg.type) {
            case 'engine_status': {
              if (msg.camera && typeof msg.camera === 'object') {
                store.setCamera(msg.camera as CameraStatus);
              }
              if (typeof msg.armed === 'boolean') store.setArmed(msg.armed);
              if (typeof msg.emergency_stopped === 'boolean') {
                store.setEmergencyStopped(msg.emergency_stopped);
              }
              if ('active_module' in msg) {
                store.setActiveModule((msg.active_module as ModuleId | null) ?? null);
              }
              break;
            }
            case 'tracking_update': {
              store.setTrackingUpdate({
                fps: Number(msg.fps ?? 0),
                hands: (msg.hands as HandData[]) || [],
                gesture: (msg.gesture as GestureEvent) || store.currentGesture,
                active_module: (msg.active_module as ModuleId | null) ?? null,
                armed: Boolean(msg.armed),
              });
              break;
            }
            case 'gesture_detected': {
              store.pushGestureHistory({
                timestamp: String(msg.timestamp || new Date().toISOString()),
                gesture: String(msg.gesture || 'none'),
                confidence: Number(msg.confidence ?? 0),
                state: String(msg.state || 'DETECTED'),
                hand: String(msg.hand || 'unknown'),
                module: (msg.module as string | null) ?? null,
              });
              break;
            }
            case 'active_module': {
              store.setActiveModule((msg.active_module as ModuleId | null) ?? null);
              if (typeof msg.armed === 'boolean') store.setArmed(msg.armed);
              break;
            }
            case 'module_result': {
              store.setLastModuleResult(msg);
              break;
            }
            case 'smart_home_status': {
              const { type: _t, version: _v, timestamp: _ts, ...state } = msg;
              store.setSmartHome(state as unknown as SmartHomeState);
              break;
            }
            case 'emergency_stop': {
              store.setArmed(false);
              store.setEmergencyStopped(true);
              store.setActiveModule(null);
              store.addToast({
                kind: 'error',
                title: 'EMERGENCY STOP TRIGGERED',
                message: 'Automation disarmed and active module deactivated immediately.',
              });
              break;
            }
            case 'error': {
              store.addToast({
                kind: 'error',
                title: 'Engine Error',
                message: String(msg.message || 'Unknown error'),
              });
              break;
            }
            default:
              break;
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = (ev) => {
        wsRef.current = null;
        registerEngineSocket(null);
        if (ev.code === 4401) {
          // Unauthorized token -> clear session
          useGestureXStore.getState().disconnectSession();
          useGestureXStore.getState().addToast({
            kind: 'warning',
            title: 'Pairing Expired',
            message: 'Please re-pair with the local Python engine.',
          });
          return;
        }
        if (stoppedRef.current) return;
        useGestureXStore.getState().setWsStatus(false, true);
        reconnectTimer.current = window.setTimeout(connect, retryDelay);
        retryDelay = Math.min(8000, retryDelay * 1.5);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      stoppedRef.current = true;
      if (reconnectTimer.current) window.clearTimeout(reconnectTimer.current);
      registerEngineSocket(null);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [token]);
}
