"""Versioned Pydantic schemas for GestureX AI REST and WebSocket protocol."""

from __future__ import annotations

import math
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator


PROTOCOL_VERSION = 1


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class GestureState(str, Enum):
    UNKNOWN = "UNKNOWN"
    DETECTED = "DETECTED"
    STABLE = "STABLE"
    EXECUTED = "EXECUTED"
    COOLDOWN = "COOLDOWN"


class CameraState(str, Enum):
    STOPPED = "stopped"
    STARTING = "starting"
    ACTIVE = "active"
    PAUSED = "paused"
    ERROR = "error"


class ModuleId(str, Enum):
    VIRTUAL_MOUSE = "virtual_mouse"
    VOLUME_CONTROLLER = "volume_controller"
    PRESENTATION = "presentation"
    AIR_DRAWING = "air_drawing"
    THREE_D_CONTROLLER = "three_d_controller"
    SMART_HOME = "smart_home"
    SIGN_LANGUAGE = "sign_language"
    GAMING = "gaming"
    VIRTUAL_KEYBOARD = "virtual_keyboard"
    DESKTOP_ASSISTANT = "desktop_assistant"


class SmartHomeCommandStatus(str, Enum):
    CONNECTED = "CONNECTED"
    DISCONNECTED = "DISCONNECTED"
    COMMAND_PENDING = "COMMAND_PENDING"
    ACKNOWLEDGED = "ACKNOWLEDGED"
    FAILED = "FAILED"


class LandmarkPoint(BaseModel):
    x: float
    y: float
    z: float = 0.0

    @field_validator("x", "y", "z")
    @classmethod
    def must_be_finite(cls, v: float) -> float:
        if not math.isfinite(v):
            raise ValueError("Landmark coordinate must be a finite number.")
        return v


class FingerStates(BaseModel):
    thumb: bool = False
    index: bool = False
    middle: bool = False
    ring: bool = False
    pinky: bool = False
    confidences: Dict[str, float] = Field(default_factory=dict)


class HandData(BaseModel):
    handedness: Literal["left", "right", "unknown"] = "unknown"
    score: float = 0.0
    landmarks: List[LandmarkPoint] = Field(default_factory=list)
    finger_states: FingerStates = Field(default_factory=FingerStates)
    bbox: List[float] = Field(default_factory=lambda: [0.0, 0.0, 0.0, 0.0])  # x1, y1, x2, y2 normalized
    pinch_thumb_index: float = 1.0
    pinch_thumb_middle: float = 1.0


class GestureEvent(BaseModel):
    name: str = "none"
    confidence: float = 0.0
    state: GestureState = GestureState.UNKNOWN
    hand: Literal["left", "right", "both", "unknown"] = "unknown"
    is_one_shot: bool = False
    hold_duration_ms: float = 0.0
    metadata: Dict[str, Any] = Field(default_factory=dict)


class PairRequest(BaseModel):
    pairing_code: str = Field(..., min_length=4, max_length=64)
    client_name: str = Field(default="GestureX Web Client", max_length=80)


class PairResponse(BaseModel):
    token: str
    expires_at: str
    ttl_seconds: int
    protocol_version: int = PROTOCOL_VERSION


class CameraStartRequest(BaseModel):
    camera_index: Optional[int] = Field(default=None, ge=0, le=10)
    width: Optional[int] = Field(default=None, ge=320, le=1920)
    height: Optional[int] = Field(default=None, ge=240, le=1080)
    target_fps: Optional[int] = Field(default=None, ge=5, le=60)


class ModuleActivateRequest(BaseModel):
    module_id: ModuleId
    command_id: Optional[str] = Field(default=None, max_length=128)


class ArmRequest(BaseModel):
    armed: bool
    confirm: bool = False
    command_id: Optional[str] = Field(default=None, max_length=128)


class GestureMappingUpdate(BaseModel):
    module_id: ModuleId
    mappings: Dict[str, str] = Field(default_factory=dict)
    hold_duration_ms: Optional[int] = Field(default=None, ge=50, le=3000)
    cooldown_ms: Optional[int] = Field(default=None, ge=50, le=5000)
    confidence_threshold: Optional[float] = Field(default=None, ge=0.1, le=0.99)


class SmartHomeCommandRequest(BaseModel):
    device: Literal["light", "fan", "motor", "exhaust_fan", "emergency_all"]
    action: Literal["on", "off", "toggle", "emergency_off"]
    command_id: str = Field(..., min_length=4, max_length=128)
    confirm: bool = False

    @field_validator("device")
    @classmethod
    def validate_device(cls, v: str) -> str:
        allowed = {"light", "fan", "motor", "exhaust_fan", "emergency_all"}
        if v not in allowed:
            raise ValueError(f"Unsupported device: {v}")
        return v


class VirtualKeyboardConfigRequest(BaseModel):
    external_typing_enabled: bool = False
    confirm: bool = False


class DesktopAssistantActionRequest(BaseModel):
    action_id: str = Field(..., min_length=2, max_length=64)
    confirm: bool = False
    command_id: Optional[str] = Field(default=None, max_length=128)


class PresentationConfigRequest(BaseModel):
    next_slide_key: str = Field(default="right", max_length=32)
    prev_slide_key: str = Field(default="left", max_length=32)
    start_key: str = Field(default="f5", max_length=32)
    pause_key: str = Field(default="b", max_length=32)


class SignSampleCaptureRequest(BaseModel):
    label: str = Field(..., min_length=1, max_length=32)
    landmarks: List[LandmarkPoint] = Field(..., min_length=21, max_length=21)


class SignTrainRequest(BaseModel):
    validation_ratio: float = Field(default=0.25, ge=0.1, le=0.5)
    k_neighbors: int = Field(default=3, ge=1, le=11)


class CameraSettings(BaseModel):
    camera_index: int = Field(default=0, ge=0, le=10)
    width: int = Field(default=640, ge=320, le=1920)
    height: int = Field(default=480, ge=240, le=1080)
    target_fps: int = Field(default=30, ge=5, le=60)
    preview_quality: int = Field(default=72, ge=30, le=95)
    mirror_preview: bool = True
    performance_mode: Literal["performance", "balanced", "high_quality"] = "balanced"


class RecognitionSettings(BaseModel):
    min_detection_confidence: float = Field(default=0.6, ge=0.2, le=0.95)
    min_tracking_confidence: float = Field(default=0.5, ge=0.2, le=0.95)
    gesture_confidence_threshold: float = Field(default=0.65, ge=0.2, le=0.95)
    sensitivity: float = Field(default=1.0, ge=0.3, le=2.5)
    hold_duration_ms: int = Field(default=280, ge=80, le=2000)
    cooldown_ms: int = Field(default=650, ge=150, le=3000)
    smoothing_alpha: float = Field(default=0.45, ge=0.1, le=0.95)
    max_hands: int = Field(default=2, ge=1, le=2)


class MouseSettings(BaseModel):
    cursor_speed: float = Field(default=1.2, ge=0.3, le=3.0)
    smoothing: float = Field(default=0.35, ge=0.05, le=0.95)
    pinch_click_threshold: float = Field(default=0.055, ge=0.02, le=0.15)
    scroll_speed: int = Field(default=3, ge=1, le=10)
    boundary_margin: float = Field(default=0.12, ge=0.0, le=0.3)
    drag_hold_ms: int = Field(default=450, ge=200, le=1500)


class SmartHomeSettings(BaseModel):
    base_url: str = Field(default="", max_length=256)
    protocol: Literal["http", "mqtt"] = "http"
    auth_token: str = Field(default="", max_length=256)
    timeout_seconds: float = Field(default=4.0, ge=1.0, le=15.0)
    device_names: Dict[str, str] = Field(
        default_factory=lambda: {
            "light": "Main Light",
            "fan": "Ceiling Fan",
            "motor": "Water Motor",
            "exhaust_fan": "Exhaust Fan",
        }
    )


class PrivacySettings(BaseModel):
    local_processing_only: bool = True
    analytics_retention_days: int = Field(default=30, ge=1, le=365)


class AppSettings(BaseModel):
    camera: CameraSettings = Field(default_factory=CameraSettings)
    recognition: RecognitionSettings = Field(default_factory=RecognitionSettings)
    mouse: MouseSettings = Field(default_factory=MouseSettings)
    smart_home: SmartHomeSettings = Field(default_factory=SmartHomeSettings)
    privacy: PrivacySettings = Field(default_factory=PrivacySettings)
    disabled_modules: List[ModuleId] = Field(default_factory=list)
    default_module: Optional[ModuleId] = None
    gesture_mappings: Dict[str, Dict[str, str]] = Field(default_factory=dict)
    presentation_shortcuts: PresentationConfigRequest = Field(default_factory=PresentationConfigRequest)
