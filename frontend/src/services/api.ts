import type {
  AnalyticsSummary,
  AppSettings,
  CameraStatus,
  LandmarkPoint,
  ModuleId,
  ModuleInfo,
  SmartHomeState,
} from '../types/protocol';
import { getEngineUrl, getSavedToken } from './config';

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

async function request<T>(path: string, options: RequestInit = {}, auth = true): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (auth) {
    const token = getSavedToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  const resp = await fetch(`${getEngineUrl()}${path}`, {
    ...options,
    headers,
  });
  const text = await resp.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!resp.ok) {
    const msg =
      typeof data === 'object' && data && 'detail' in data
        ? typeof (data as { detail: unknown }).detail === 'string'
          ? (data as { detail: string }).detail
          : ((data as { detail: { message?: string } }).detail?.message ?? `Request failed (${resp.status})`)
        : `Request failed (${resp.status})`;
    throw new ApiError(msg, resp.status, data);
  }
  return data as T;
}

export const api = {
  health: () =>
    request<{
      ok: boolean;
      service: string;
      protocol_version: number;
      pairing_required: boolean;
      camera_state: string;
      model_status: string;
    }>('/api/health', {}, false),

  pair: (pairingCode: string, clientName = 'GestureX Web Client') =>
    request<{ token: string; expires_at: string; ttl_seconds: number }>(
      '/api/auth/pair',
      {
        method: 'POST',
        body: JSON.stringify({ pairing_code: pairingCode, client_name: clientName }),
      },
      false,
    ),

  status: () => request<Record<string, unknown>>('/api/status'),

  cameraStatus: () => request<CameraStatus>('/api/camera/status'),
  cameraStart: (opts?: { camera_index?: number; width?: number; height?: number; target_fps?: number }) =>
    request<{ ok: boolean; message: string; camera: CameraStatus }>('/api/camera/start', {
      method: 'POST',
      body: JSON.stringify(opts || {}),
    }),
  cameraStop: () => request<{ ok: boolean; camera: CameraStatus }>('/api/camera/stop', { method: 'POST' }),
  cameraPause: () => request<{ ok: boolean; camera: CameraStatus }>('/api/camera/pause', { method: 'POST' }),
  cameraResume: () => request<{ ok: boolean; camera: CameraStatus }>('/api/camera/resume', { method: 'POST' }),

  listModules: () =>
    request<{ active_module: ModuleId | null; armed: boolean; modules: ModuleInfo[] }>('/api/modules'),
  activateModule: (moduleId: ModuleId) =>
    request<{ ok: boolean; active_module: ModuleId; message: string }>('/api/modules/activate', {
      method: 'POST',
      body: JSON.stringify({
        module_id: moduleId,
        command_id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      }),
    }),
  deactivateModule: () =>
    request<{ ok: boolean; active_module: null; message: string }>('/api/modules/deactivate', {
      method: 'POST',
    }),

  setArmed: (armed: boolean, confirm: boolean) =>
    request<{ ok: boolean; armed: boolean; message: string }>('/api/system/arm', {
      method: 'POST',
      body: JSON.stringify({
        armed,
        confirm,
        command_id: `arm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      }),
    }),

  emergencyStop: () =>
    request<{ ok: boolean; emergency_stopped: boolean; armed: boolean; previous_module: string | null }>(
      '/api/system/emergency-stop',
      { method: 'POST' },
    ),

  listGestures: () =>
    request<{
      available_gestures: string[];
      mappings: Record<string, Record<string, string>>;
      recognition: AppSettings['recognition'];
    }>('/api/gestures'),

  configureGestures: (payload: {
    module_id: ModuleId;
    mappings: Record<string, string>;
    hold_duration_ms?: number;
    cooldown_ms?: number;
    confidence_threshold?: number;
  }) =>
    request<{ ok: boolean; mappings: Record<string, Record<string, string>> }>('/api/gestures/configure', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSettings: () => request<AppSettings>('/api/settings'),
  updateSettings: (settings: AppSettings) =>
    request<{ ok: boolean; settings: AppSettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),
  resetSettings: () =>
    request<{ ok: boolean; settings: AppSettings }>('/api/settings/reset', { method: 'POST' }),

  smartHomeStatus: (probe = false) =>
    request<SmartHomeState>(`/api/smart-home/status${probe ? '?probe=true' : ''}`),
  smartHomeCommand: (payload: {
    device: 'light' | 'fan' | 'motor' | 'exhaust_fan' | 'emergency_all';
    action: 'on' | 'off' | 'toggle' | 'emergency_off';
    confirm?: boolean;
  }) =>
    request<Record<string, unknown>>('/api/smart-home/command', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        command_id: `sh-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      }),
    }),

  signInfo: () =>
    request<{
      vocabulary: Record<string, string>;
      disclaimer: string;
      total_samples: number;
      label_counts: Record<string, number>;
      model: {
        version: string;
        algorithm: string;
        k_neighbors: number;
        trained_at: string;
        train_count: number;
        val_count: number;
        validation_accuracy: number;
        labels: string[];
      } | null;
    }>('/api/sign-language/info'),

  captureSignSample: (label: string, landmarks: LandmarkPoint[]) =>
    request<{ ok: boolean; label: string; total_samples: number; label_counts: Record<string, number> }>(
      '/api/sign-language/samples',
      { method: 'POST', body: JSON.stringify({ label, landmarks }) },
    ),

  trainSignModel: (validation_ratio = 0.25, k_neighbors = 3) =>
    request<{
      ok: boolean;
      version: string;
      validation_accuracy: number;
      train_count: number;
      val_count: number;
      labels: string[];
    }>('/api/sign-language/train', {
      method: 'POST',
      body: JSON.stringify({ validation_ratio, k_neighbors }),
    }),

  clearSignDataset: () => request<{ ok: boolean }>('/api/sign-language/dataset', { method: 'DELETE' }),

  setExternalTyping: (enabled: boolean, confirm: boolean) =>
    request<{ ok: boolean; external_typing_enabled: boolean; message: string }>(
      '/api/modules/virtual-keyboard/external-typing',
      { method: 'POST', body: JSON.stringify({ external_typing_enabled: enabled, confirm }) },
    ),

  runDesktopAction: (actionId: string, confirm = false) =>
    request<{ ok: boolean; action_id: string; label: string; message: string }>(
      '/api/modules/desktop-assistant/action',
      {
        method: 'POST',
        body: JSON.stringify({
          action_id: actionId,
          confirm,
          command_id: `da-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        }),
      },
    ),

  updatePresentationShortcuts: (shortcuts: AppSettings['presentation_shortcuts']) =>
    request<{ ok: boolean }>('/api/modules/presentation/shortcuts', {
      method: 'POST',
      body: JSON.stringify(shortcuts),
    }),

  analytics: () => request<AnalyticsSummary>('/api/analytics/session'),
  clearAnalytics: () => request<{ ok: boolean }>('/api/analytics/session', { method: 'DELETE' }),
};
