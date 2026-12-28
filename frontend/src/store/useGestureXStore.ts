import { create } from 'zustand';
import type {
  AnalyticsSummary,
  AppSettings,
  CameraStatus,
  GestureEvent,
  HandData,
  ModuleId,
  ModuleInfo,
  SmartHomeState,
  ToastItem,
} from '../types/protocol';
import { clearSavedToken, getSavedToken, getUiPrefs, saveUiPrefs } from '../services/config';

const DEFAULT_GESTURE: GestureEvent = {
  name: 'none',
  confidence: 0,
  state: 'UNKNOWN',
  hand: 'unknown',
  is_one_shot: false,
  hold_duration_ms: 0,
};

export interface GestureHistoryItem {
  id: string;
  timestamp: string;
  gesture: string;
  confidence: number;
  state: string;
  hand: string;
  module: string | null;
}

interface GestureXState {
  // Connection & auth
  engineReachable: boolean;
  paired: boolean;
  token: string | null;
  wsConnected: boolean;
  wsReconnecting: boolean;
  pairingModalOpen: boolean;

  // Engine state
  armed: boolean;
  emergencyStopped: boolean;
  activeModule: ModuleId | null;
  camera: CameraStatus | null;
  fps: number;
  hands: HandData[];
  currentGesture: GestureEvent;
  lastModuleResult: Record<string, unknown> | null;
  modules: ModuleInfo[];
  smartHome: SmartHomeState | null;
  settings: AppSettings | null;
  analytics: AnalyticsSummary | null;

  // UI
  sidebarCollapsed: boolean;
  gestureHistory: GestureHistoryItem[];
  toasts: ToastItem[];
  theme: 'dark' | 'light';
  accent: 'cyan' | 'purple' | 'blue';
  animationIntensity: 'full' | 'subtle' | 'minimal';

  // Actions
  setEngineReachable: (v: boolean) => void;
  setToken: (token: string | null) => void;
  setWsStatus: (connected: boolean, reconnecting?: boolean) => void;
  setPairingModalOpen: (open: boolean) => void;
  setArmed: (armed: boolean) => void;
  setEmergencyStopped: (stopped: boolean) => void;
  setActiveModule: (id: ModuleId | null) => void;
  setCamera: (cam: CameraStatus | null) => void;
  setTrackingUpdate: (payload: {
    fps: number;
    hands: HandData[];
    gesture: GestureEvent;
    active_module: ModuleId | null;
    armed: boolean;
  }) => void;
  pushGestureHistory: (item: Omit<GestureHistoryItem, 'id'>) => void;
  clearGestureHistory: () => void;
  setLastModuleResult: (res: Record<string, unknown> | null) => void;
  setModules: (modules: ModuleInfo[]) => void;
  setSmartHome: (sh: SmartHomeState | null) => void;
  setSettings: (s: AppSettings | null) => void;
  setAnalytics: (a: AnalyticsSummary | null) => void;
  toggleSidebar: () => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  setUiPrefs: (prefs: {
    theme?: 'dark' | 'light';
    accent?: 'cyan' | 'purple' | 'blue';
    animationIntensity?: 'full' | 'subtle' | 'minimal';
  }) => void;
  disconnectSession: () => void;
}

const initialPrefs = getUiPrefs();
const initialToken = getSavedToken();

export const useGestureXStore = create<GestureXState>((set, get) => ({
  engineReachable: false,
  paired: Boolean(initialToken),
  token: initialToken,
  wsConnected: false,
  wsReconnecting: false,
  pairingModalOpen: false,

  armed: false,
  emergencyStopped: false,
  activeModule: null,
  camera: null,
  fps: 0,
  hands: [],
  currentGesture: DEFAULT_GESTURE,
  lastModuleResult: null,
  modules: [],
  smartHome: null,
  settings: null,
  analytics: null,

  sidebarCollapsed: false,
  gestureHistory: [],
  toasts: [],
  theme: initialPrefs.theme,
  accent: initialPrefs.accent,
  animationIntensity: initialPrefs.animationIntensity,

  setEngineReachable: (v) => set({ engineReachable: v }),
  setToken: (token) => set({ token, paired: Boolean(token) }),
  setWsStatus: (wsConnected, wsReconnecting = false) => set({ wsConnected, wsReconnecting }),
  setPairingModalOpen: (pairingModalOpen) => set({ pairingModalOpen }),
  setArmed: (armed) => set({ armed }),
  setEmergencyStopped: (emergencyStopped) => set({ emergencyStopped }),
  setActiveModule: (activeModule) => set({ activeModule }),
  setCamera: (camera) => set({ camera, fps: camera?.fps ?? get().fps }),
  setTrackingUpdate: (payload) =>
    set({
      fps: payload.fps,
      hands: payload.hands,
      currentGesture: payload.gesture,
      activeModule: payload.active_module,
      armed: payload.armed,
    }),
  pushGestureHistory: (item) =>
    set((s) => ({
      gestureHistory: [{ ...item, id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}` }, ...s.gestureHistory].slice(0, 40),
    })),
  clearGestureHistory: () => set({ gestureHistory: [] }),
  setLastModuleResult: (lastModuleResult) => set({ lastModuleResult }),
  setModules: (modules) => set({ modules }),
  setSmartHome: (smartHome) => set({ smartHome }),
  setSettings: (settings) => set({ settings }),
  setAnalytics: (analytics) => set({ analytics }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  addToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-4), { ...toast, id }] }));
    window.setTimeout(() => {
      get().dismissToast(id);
    }, 4500);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setUiPrefs: (prefs) => {
    const next = {
      theme: prefs.theme ?? get().theme,
      accent: prefs.accent ?? get().accent,
      animationIntensity: prefs.animationIntensity ?? get().animationIntensity,
    };
    saveUiPrefs(next);
    if (next.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    set(next);
  },
  disconnectSession: () => {
    clearSavedToken();
    set({
      token: null,
      paired: false,
      wsConnected: false,
      wsReconnecting: false,
      armed: false,
      activeModule: null,
      hands: [],
      fps: 0,
      currentGesture: DEFAULT_GESTURE,
    });
  },
}));
