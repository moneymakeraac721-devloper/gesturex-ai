"""Persistent settings service with safe defaults."""

from __future__ import annotations

import json
import os
import threading
from pathlib import Path
from typing import Dict

from app.config import config
from app.schemas import AppSettings, ModuleId
from app.utils.logging_utils import get_logger

logger = get_logger(__name__)

DEFAULT_GESTURE_MAPPINGS: Dict[str, Dict[str, str]] = {
    ModuleId.VIRTUAL_MOUSE.value: {
        "one_finger": "move_cursor",
        "pinch_index": "left_click",
        "pinch_middle": "right_click",
        "two_fingers": "scroll_mode",
        "fist": "pause",
    },
    ModuleId.VOLUME_CONTROLLER.value: {
        "pinch_index": "adjust_volume",
        "fist": "mute",
        "open_palm": "unmute",
    },
    ModuleId.PRESENTATION.value: {
        "swipe_right": "next_slide",
        "swipe_left": "prev_slide",
        "open_palm": "resume_slideshow",
        "fist": "pause_slideshow",
        "two_fingers": "laser_pointer",
    },
    ModuleId.AIR_DRAWING.value: {
        "one_finger": "draw",
        "two_fingers": "eraser",
        "three_fingers": "cycle_tool",
        "open_palm": "stop_drawing",
    },
    ModuleId.THREE_D_CONTROLLER.value: {
        "open_palm": "rotate",
        "pinch_index": "grab_move",
        "two_hands": "scale",
        "fist": "freeze",
        "two_fingers": "toggle_wireframe",
        "thumbs_up": "reset_model",
    },
    ModuleId.SMART_HOME.value: {
        "one_finger": "toggle_light",
        "two_fingers": "toggle_fan",
        "three_fingers": "toggle_motor",
        "four_fingers": "toggle_exhaust_fan",
        "open_palm": "emergency_off",
    },
    ModuleId.SIGN_LANGUAGE.value: {
        "static_sign": "predict_sign",
    },
    ModuleId.GAMING.value: {
        "fist": "rock",
        "open_palm": "paper",
        "two_fingers": "scissors",
        "one_finger": "aim",
        "pinch_index": "select",
    },
    ModuleId.VIRTUAL_KEYBOARD.value: {
        "one_finger": "highlight_key",
        "pinch_index": "select_key",
        "open_palm": "space",
        "two_fingers": "backspace",
    },
    ModuleId.DESKTOP_ASSISTANT.value: {
        "one_finger": "media_play_pause",
        "swipe_right": "media_next",
        "swipe_left": "media_prev",
        "three_fingers": "open_browser",
        "four_fingers": "brightness_up",
    },
}


class SettingsService:
    """Thread-safe persistence for GestureX AI user configuration."""

    def __init__(self, path: Path | None = None) -> None:
        self._path = path or config.settings_file
        self._lock = threading.RLock()
        self._settings: AppSettings = self._load()

    def _build_default(self) -> AppSettings:
        return AppSettings(
            camera={
                "camera_index": config.camera_index,
                "width": config.camera_width,
                "height": config.camera_height,
                "target_fps": config.camera_fps,
            },
            smart_home={
                "base_url": config.esp32_base_url,
                "protocol": "mqtt" if config.esp32_protocol == "mqtt" else "http",
                "auth_token": config.esp32_auth_token,
                "timeout_seconds": config.esp32_timeout_seconds,
            },
            privacy={
                "local_processing_only": True,
                "analytics_retention_days": config.analytics_retention_days,
            },
            gesture_mappings={k: dict(v) for k, v in DEFAULT_GESTURE_MAPPINGS.items()},
        )

    def _load(self) -> AppSettings:
        default = self._build_default()
        if not self._path.exists():
            return default
        try:
            raw = json.loads(self._path.read_text(encoding="utf-8"))
            loaded = AppSettings.model_validate(raw)
            # Ensure new default mapping keys exist without overwriting user values
            merged_mappings = {k: dict(v) for k, v in DEFAULT_GESTURE_MAPPINGS.items()}
            for mod_id, mappings in loaded.gesture_mappings.items():
                merged_mappings[mod_id] = {**merged_mappings.get(mod_id, {}), **mappings}
            loaded.gesture_mappings = merged_mappings
            return loaded
        except Exception as exc:
            logger.warning("Failed to load settings from %s, using defaults: %s", self._path, exc)
            return default

    def _save(self) -> None:
        try:
            self._path.parent.mkdir(parents=True, exist_ok=True)
            tmp_path = self._path.with_suffix(self._path.suffix + ".tmp")
            tmp_path.write_text(
                json.dumps(self._settings.model_dump(mode="json"), indent=2),
                encoding="utf-8",
            )
            os.replace(tmp_path, self._path)
        except Exception as exc:
            logger.error("Failed to save settings to %s: %s", self._path, exc)

    def get(self) -> AppSettings:
        with self._lock:
            return self._settings.model_copy(deep=True)

    def get_public(self) -> dict:
        """Returns settings without exposing raw ESP32 auth tokens to UI."""
        data = self.get().model_dump(mode="json")
        token = data.get("smart_home", {}).get("auth_token", "")
        data["smart_home"]["has_auth_token"] = bool(token)
        data["smart_home"]["auth_token"] = ""
        return data

    def update(self, new_settings: AppSettings) -> AppSettings:
        with self._lock:
            # Preserve existing ESP32 auth token if caller sends empty placeholder
            if not new_settings.smart_home.auth_token and self._settings.smart_home.auth_token:
                new_settings.smart_home.auth_token = self._settings.smart_home.auth_token
            self._settings = new_settings.model_copy(deep=True)
            self._save()
            return self._settings.model_copy(deep=True)

    def update_mappings(
        self,
        module_id: str,
        mappings: Dict[str, str],
        hold_duration_ms: int | None = None,
        cooldown_ms: int | None = None,
        confidence_threshold: float | None = None,
    ) -> AppSettings:
        with self._lock:
            current = self._settings.model_copy(deep=True)
            current.gesture_mappings[module_id] = {
                **current.gesture_mappings.get(module_id, {}),
                **mappings,
            }
            if hold_duration_ms is not None:
                current.recognition.hold_duration_ms = hold_duration_ms
            if cooldown_ms is not None:
                current.recognition.cooldown_ms = cooldown_ms
            if confidence_threshold is not None:
                current.recognition.gesture_confidence_threshold = confidence_threshold
            self._settings = current
            self._save()
            return self._settings.model_copy(deep=True)

    def reset(self) -> AppSettings:
        with self._lock:
            self._settings = self._build_default()
            self._save()
            return self._settings.model_copy(deep=True)


settings_service = SettingsService()
