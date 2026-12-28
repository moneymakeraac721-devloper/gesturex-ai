"""Module 01: AI Virtual Mouse — safe smoothed cursor & click control."""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional

from app.hardware.platform_adapters import MouseAdapter
from app.modules.base import BaseModule
from app.schemas import GestureEvent, GestureState, HandData, ModuleId
from app.services.settings_service import settings_service
from app.vision.gesture_smoothing import PointSmoother2D
from app.vision.landmarks import INDEX_TIP, MIDDLE_TIP, palm_scale


class VirtualMouseModule(BaseModule):
    module_id = ModuleId.VIRTUAL_MOUSE
    display_name = "AI Virtual Mouse"
    description = "Control the OS cursor, clicks, drag-and-drop, and scroll using hand gestures."
    requires_arm = True

    def __init__(self, adapter: Optional[MouseAdapter] = None) -> None:
        self._adapter = adapter or MouseAdapter()
        self._smoother = PointSmoother2D(alpha=0.35)
        self._last_click_ts: float = 0.0
        self._last_left_click_ts: float = 0.0
        self._pinch_start_ts: float = 0.0
        self._is_dragging: bool = False
        self._is_pinched: bool = False
        self._last_scroll_y: Optional[float] = None
        self._paused: bool = False
        self._cursor_pos = {"x": 0.5, "y": 0.5}
        self._last_action: str = "idle"
        self._last_result: str = "Disarmed"

    def reset_state(self) -> None:
        if self._is_dragging:
            try:
                self._adapter.mouse_up("left")
            except Exception:
                pass
            self._is_dragging = False
        self._is_pinched = False
        self._pinch_start_ts = 0.0
        self._last_scroll_y = None
        self._paused = False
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
            if self._is_dragging and armed:
                self._adapter.mouse_up("left")
            self._is_dragging = False
            self._is_pinched = False
            self._last_scroll_y = None
            return None

        primary = hands[0]
        if len(primary.landmarks) < 21:
            return None

        cfg = settings_service.get().mouse
        self._smoother.set_alpha(cfg.smoothing)
        now = time.monotonic()

        # Fist pauses mouse control
        if gesture.name == "fist" and gesture.confidence >= 0.65:
            if self._is_dragging and armed:
                self._adapter.mouse_up("left")
                self._is_dragging = False
            self._paused = True
            self._last_action = "paused"
            return {"module": self.module_id.value, "action": "pause", "paused": True, "cursor": self._cursor_pos, "armed": armed}
        self._paused = False

        # Compute mapped & smoothed cursor position from index tip
        raw_x = primary.landmarks[INDEX_TIP].x
        raw_y = primary.landmarks[INDEX_TIP].y
        margin = max(0.0, min(0.35, cfg.boundary_margin))
        norm_x = max(0.0, min(1.0, (raw_x - margin) / max(0.1, 1.0 - 2.0 * margin)))
        norm_y = max(0.0, min(1.0, (raw_y - margin) / max(0.1, 1.0 - 2.0 * margin)))
        sx, sy = self._smoother.update(norm_x, norm_y)
        self._cursor_pos = {"x": round(sx, 4), "y": round(sy, 4)}

        action_name = "move_cursor"
        executed = False
        message = "Tracking cursor (disarmed — arm desktop automation to move OS mouse)."

        fs = primary.finger_states
        # Two-finger vertical scroll mode
        if fs.index and fs.middle and not fs.ring and not fs.pinky:
            mid_y = (primary.landmarks[INDEX_TIP].y + primary.landmarks[MIDDLE_TIP].y) * 0.5
            if self._last_scroll_y is not None:
                dy = self._last_scroll_y - mid_y
                if abs(dy) > 0.015:
                    scroll_amount = int(dy * cfg.scroll_speed * 22)
                    action_name = "scroll"
                    if armed:
                        ok, msg = self._adapter.scroll(scroll_amount)
                        executed = ok
                        message = msg
                    else:
                        message = f"Scroll preview ({scroll_amount}) [disarmed]"
            self._last_scroll_y = mid_y
            return {
                "module": self.module_id.value,
                "action": action_name,
                "cursor": self._cursor_pos,
                "executed": executed,
                "message": message,
                "armed": armed,
                "dragging": self._is_dragging,
                "paused": self._paused,
            }
        self._last_scroll_y = None

        # Move OS cursor when armed
        screen_w, screen_h = self._adapter.screen_size()
        px = int(sx * screen_w)
        py = int(sy * screen_h)
        if armed:
            ok, msg = self._adapter.move_to(px, py)
            executed = ok
            message = msg

        # Pinch-based left click / drag using scale-invariant palm-normalized ratio
        scale = palm_scale(primary.landmarks)
        pinch_idx_ratio = primary.pinch_thumb_index / max(scale, 1e-4)
        pinch_mid_ratio = primary.pinch_thumb_middle / max(scale, 1e-4)
        ratio_thresh = max(0.24, min(0.55, cfg.pinch_click_threshold * 6.0))
        pinch_idx = pinch_idx_ratio
        pinch_mid = pinch_mid_ratio
        thresh = ratio_thresh

        if pinch_idx < thresh:
            if not self._is_pinched:
                self._is_pinched = True
                self._pinch_start_ts = now
                if now - self._last_click_ts >= 0.38:
                    is_double = 0.08 < (now - self._last_left_click_ts) < 0.48
                    action_name = "double_click" if is_double else "left_click"
                    self._last_click_ts = now
                    self._last_left_click_ts = 0.0 if is_double else now
                    if armed:
                        ok, msg = self._adapter.click("left", clicks=2 if is_double else 1)
                        executed = ok
                        message = msg
                    else:
                        message = f"Detected {action_name} [disarmed]"
            elif not self._is_dragging and (now - self._pinch_start_ts) * 1000.0 >= cfg.drag_hold_ms:
                self._is_dragging = True
                action_name = "drag_start"
                if armed:
                    ok, msg = self._adapter.mouse_down("left")
                    executed = ok
                    message = msg
                else:
                    message = "Drag hold detected [disarmed]"
        else:
            if self._is_dragging:
                self._is_dragging = False
                action_name = "drag_end"
                if armed:
                    ok, msg = self._adapter.mouse_up("left")
                    executed = ok
                    message = msg
            self._is_pinched = False
            self._pinch_start_ts = 0.0

        # Right click (thumb + middle pinch) — one-shot with cooldown
        if (
            pinch_mid < thresh
            and not self._is_pinched
            and (now - self._last_click_ts >= 0.55)
            and gesture.state in (GestureState.EXECUTED, GestureState.STABLE)
        ):
            self._last_click_ts = now
            action_name = "right_click"
            if armed:
                ok, msg = self._adapter.click("right", clicks=1)
                executed = ok
                message = msg
            else:
                message = "Right click detected [disarmed]"

        self._last_action = action_name
        self._last_result = message
        return {
            "module": self.module_id.value,
            "action": action_name,
            "cursor": self._cursor_pos,
            "screen_pos": {"x": px, "y": py},
            "dragging": self._is_dragging,
            "paused": self._paused,
            "pinch_index": round(pinch_idx, 4),
            "pinch_middle": round(pinch_mid, 4),
            "executed": executed,
            "message": message,
            "armed": armed,
        }

    def get_status(self) -> Dict[str, Any]:
        return {
            **super().get_status(),
            "available": self._adapter.available,
            "status_detail": self._adapter.error or "PyAutoGUI ready (failsafe enabled)",
            "cursor": self._cursor_pos,
            "last_action": self._last_action,
            "last_result": self._last_result,
            "paused": self._paused,
            "dragging": self._is_dragging,
        }
