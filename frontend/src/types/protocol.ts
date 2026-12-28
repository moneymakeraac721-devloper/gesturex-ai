export type GestureState = 'UNKNOWN' | 'DETECTED' | 'STABLE' | 'EXECUTED' | 'COOLDOWN';

export type CameraState = 'stopped' | 'starting' | 'active' | 'paused' | 'error';

export type ModuleId =
  | 'virtual_mouse'
  | 'volume_controller'
  | 'presentation'
  | 'air_drawing'
  | 'three_d_controller'
  | 'smart_home'
  | 'sign_language'
  | 'gaming'
  | 'virtual_keyboard'
  | 'desktop_assistant';

export type SmartHomeStatus =
  | 'CONNECTED'
  | 'DISCONNECTED'
  | 'COMMAND_PENDING'
  | 'ACKNOWLEDGED'
  | 'FAILED';

export interface LandmarkPoint {
  x: number;
  y: number;
  z: number;
}

export interface FingerStates {
  thumb: boolean;
  index: boolean;
  middle: boolean;
  ring: boolean;
  pinky: boolean;
  confidences: Record<string, number>;
}

export interface HandData {
  handedness: 'left' | 'right' | 'unknown';
  score: number;
  landmarks: LandmarkPoint[];
  finger_states: FingerStates;
  bbox: number[];
  pinch_thumb_index: number;
  pinch_thumb_middle: number;
}

export interface GestureEvent {
  name: string;
  confidence: number;
  state: GestureState;
  hand: 'left' | 'right' | 'both' | 'unknown';
  is_one_shot: boolean;
  hold_duration_ms: number;
  metadata?: Record<string, unknown>;
}

export interface CameraStatus {
  state: CameraState;
  error: string | null;
  fps: number;
  frame_count: number;
  dropped_frames: number;
  hand_count: number;
  camera_index: number;
  width: number;
  height: number;
  target_fps: number;
  paused: boolean;
  preview_mode: 'raw' | 'annotated' | 'landmarks';
  model_status: string;
  model_error: string | null;
  model_path: string;
}

export interface ModuleInfo {
  id: ModuleId;
  name: string;
  description: string;
  requires_arm: boolean;
  available: boolean;
  active: boolean;
  enabled: boolean;
  status_detail: string;
  [key: string]: unknown;
}

export interface AnalyticsSummary {
  session_started_at: string;
  session_duration_seconds: number;
  total_sessions: number;
  total_gesture_events: number;
  commands_succeeded: number;
  commands_failed: number;
  command_success_rate: number | null;
  average_fps: number | null;
  fps_history: Array<{ timestamp: string; fps: number }>;
  gesture_distribution: Array<{ name: string; count: number }>;
  module_usage: Array<{ name: string; count: number }>;
  sessions: Array<{ started_at: string; events: number; commands_ok: number; commands_failed: number }>;
  recent_activity: Array<{
    timestamp: string;
    kind: 'gesture' | 'command';
    gesture?: string;
    action?: string;
    module: string;
    confidence?: number;
    hand?: string;
    success?: boolean;
    detail?: string;
  }>;
}

export interface AppSettings {
  camera: {
    camera_index: number;
    width: number;
    height: number;
    target_fps: number;
    preview_quality: number;
    mirror_preview: boolean;
    performance_mode: 'performance' | 'balanced' | 'high_quality';
  };
  recognition: {
    min_detection_confidence: number;
    min_tracking_confidence: number;
    gesture_confidence_threshold: number;
    sensitivity: number;
    hold_duration_ms: number;
    cooldown_ms: number;
    smoothing_alpha: number;
    max_hands: number;
  };
  mouse: {
    cursor_speed: number;
    smoothing: number;
    pinch_click_threshold: number;
    scroll_speed: number;
    boundary_margin: number;
    drag_hold_ms: number;
  };
  smart_home: {
    base_url: string;
    protocol: 'http' | 'mqtt';
    auth_token: string;
    has_auth_token?: boolean;
    timeout_seconds: number;
    device_names: Record<string, string>;
  };
  privacy: {
    local_processing_only: boolean;
    analytics_retention_days: number;
  };
  disabled_modules: ModuleId[];
  default_module: ModuleId | null;
  gesture_mappings: Record<string, Record<string, string>>;
  presentation_shortcuts: {
    next_slide_key: string;
    prev_slide_key: string;
    start_key: string;
    pause_key: string;
  };
}

export interface SmartHomeState {
  connection_status: SmartHomeStatus;
  last_command_status: SmartHomeStatus;
  protocol: 'http' | 'mqtt';
  base_url: string;
  configured: boolean;
  has_auth_token: boolean;
  timeout_seconds: number;
  last_error: string | null;
  last_seen_at: string | null;
  gas_emergency: boolean;
  physical_override: boolean;
  interlocks: Record<string, string>;
  devices: Record<string, boolean | string | null>;
  history: Array<{
    timestamp: string;
    command_id: string;
    device: string;
    action: string;
    source: string;
    status: SmartHomeStatus;
    message: string;
  }>;
}

export interface ToastItem {
  id: string;
  kind: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message?: string;
}
