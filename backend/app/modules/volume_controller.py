"""Module 02: AI Volume Controller — Windows Core Audio (pycaw) adapter."""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional

from app.hardware.platform_adapters import VolumeAdapter
from app.modules.base import BaseModule
from app.schemas import GestureEvent, GestureState, HandData, ModuleId
from app.vision.gesture_smoothing import ExponentialSmoother
from app.vision.landmarks import palm_scale


class VolumeControllerModule(BaseModule):
    module_id = ModuleId.VOLUME_CONTROLLER
    display_name = "AI Volume Controller"
    description = "Adjust system volume via thumb-index pinch distance; fist mutes, open palm unmutes."
    requires_arm = True

    def __init__(self, adapter: Optional[VolumeAdapter] = None) -> None:
        self._adapter = adapter or VolumeAdapter()
        self._smoother = ExponentialSmoother(alpha=0.35)
        self._last_apply_ts = 0.0
        self._last_mute_ts = 0.0
        self._target_pct: Optional[float] = None
        self._last_action = "idle"
        self._last_message = ""

    def reset_state(self) -> None:
        self._smoother.reset()
        self._last_action = "idle"

    def handle_frame(
        self,
        hands: List[HandData],
        gesture: GestureEvent,
        armed: bool,
        mappings: Dict[str, str],
    ) -> Optional[Dict[str, Any]]:
        if not hands:
            return None
        primary = hands[0]
        if len(primary.landmarks) < 21:
            return None

        now = time.monotonic()

        # Fist mutes / Open palm unmutes on executed transition (immediate COM check)
        if gesture.name == "fist" and gesture.state == GestureState.EXECUTED and now - self._last_mute_ts > 0.6:
            self._last_mute_ts = now
            self._last_action = "mute"
            state = self._adapter.get_state()
            if armed and state["available"]:
                ok, msg, muted = self._adapter.set_mute(True)
                self._last_message = msg
                return {"module": self.module_id.value, "action": "mute", "ok": ok, "available": True, "muted": muted, "volume": state["volume"], "message": msg, "armed": armed}
            msg = state["error"] or "Disarmed — arm desktop automation to mute system audio."
            self._last_message = msg
            return {"module": self.module_id.value, "action": "mute", "ok": False, "available": state["available"], "muted": state["muted"], "volume": state["volume"], "message": msg, "armed": armed}

        if gesture.name == "open_palm" and gesture.state == GestureState.EXECUTED and now - self._last_mute_ts > 0.6:
            self._last_mute_ts = now
            self._last_action = "unmute"
            state = self._adapter.get_state()
            if armed and state["available"]:
                ok, msg, muted = self._adapter.set_mute(False)
                self._last_message = msg
                return {"module": self.module_id.value, "action": "unmute", "ok": ok, "available": True, "muted": muted, "volume": state["volume"], "message": msg, "armed": armed}
            msg = state["error"] or "Disarmed — arm desktop automation to unmute system audio."
            self._last_message = msg
            return {"module": self.module_id.value, "action": "unmute", "ok": False, "available": state["available"], "muted": state["muted"], "volume": state["volume"], "message": msg, "armed": armed}

        # Continuous thumb-index distance scaling (throttle COM queries to 80 ms)
        scale = palm_scale(primary.landmarks)
        ratio = primary.pinch_thumb_index / max(scale, 1e-4)
        raw_pct = max(0.0, min(100.0, ((ratio - 0.22) / (1.35 - 0.22)) * 100.0))
        smooth_pct = round(self._smoother.update(raw_pct), 1)
        self._target_pct = smooth_pct

        if now - self._last_apply_ts < 0.08:
            return None
        self._last_apply_ts = now
        state = self._adapter.get_state()

        if not state["available"]:
            return {
                "module": self.module_id.value,
                "action": "adjust_volume",
                "ok": False,
                "available": False,
                "target_volume": smooth_pct,
                "volume": None,
                "muted": None,
                "message": state["error"] or "System audio API unavailable.",
                "armed": armed,
            }

        if not armed:
            return {
                "module": self.module_id.value,
                "action": "preview_volume",
                "ok": False,
                "available": True,
                "target_volume": smooth_pct,
                "volume": state["volume"],
                "muted": state["muted"],
                "message": "Disarmed — previewing target volume without modifying system audio.",
                "armed": False,
            }

        ok, msg, actual = self._adapter.set_volume(smooth_pct)
        self._last_action = "adjust_volume"
        self._last_message = msg
        return {
            "module": self.module_id.value,
            "action": "adjust_volume",
            "ok": ok,
            "available": True,
            "target_volume": smooth_pct,
            "volume": actual,
            "muted": state["muted"],
            "message": msg,
            "armed": True,
        }

    def get_status(self) -> Dict[str, Any]:
        audio = self._adapter.get_state()
        return {
            **super().get_status(),
            "available": audio["available"],
            "status_detail": audio["error"] or f"Audio endpoint ready ({audio['volume']}%)",
            "volume": audio["volume"],
            "muted": audio["muted"],
            "target_volume": self._target_pct,
            "last_action": self._last_action,
            "last_message": self._last_message,
        }
