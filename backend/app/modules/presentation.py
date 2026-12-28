"""Module 03: Presentation Controller — swipe slides, resume/pause, laser pointer."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.hardware.platform_adapters import KeyboardAdapter
from app.modules.base import BaseModule
from app.schemas import GestureEvent, GestureState, HandData, ModuleId
from app.services.settings_service import settings_service
from app.vision.landmarks import INDEX_TIP


class PresentationModule(BaseModule):
    module_id = ModuleId.PRESENTATION
    display_name = "Presentation Controller"
    description = "Navigate slides with swipes, pause/resume slideshow, and toggle laser pointer."
    requires_arm = True

    def __init__(self, adapter: Optional[KeyboardAdapter] = None) -> None:
        self._adapter = adapter or KeyboardAdapter()
        self._laser_active = False
        self._slideshow_paused = False
        self._last_action = "idle"
        self._laser_point = {"x": 0.5, "y": 0.5}

    def reset_state(self) -> None:
        self._laser_active = False
        self._last_action = "idle"

    def handle_frame(
        self,
        hands: List[HandData],
        gesture: GestureEvent,
        armed: bool,
        mappings: Dict[str, str],
    ) -> Optional[Dict[str, Any]]:
        if not hands:
            self._laser_active = False
            return None

        primary = hands[0]
        shortcuts = settings_service.get().presentation_shortcuts

        # Continuous laser pointer tracking when holding two fingers
        if gesture.name == "two_fingers" and gesture.state in (GestureState.DETECTED, GestureState.STABLE, GestureState.EXECUTED):
            self._laser_active = True
            if len(primary.landmarks) >= 21:
                self._laser_point = {
                    "x": round(primary.landmarks[INDEX_TIP].x, 4),
                    "y": round(primary.landmarks[INDEX_TIP].y, 4),
                }
            return {
                "module": self.module_id.value,
                "action": "laser_pointer",
                "laser_active": True,
                "laser_point": self._laser_point,
                "paused": self._slideshow_paused,
                "ok": True,
                "armed": armed,
            }
        else:
            self._laser_active = False

        # One-shot transitions only so a single swipe never changes multiple slides
        if gesture.state != GestureState.EXECUTED:
            return None

        mapped = mappings.get(gesture.name, "")
        key_to_press: Optional[str] = None
        action_label = mapped

        if mapped == "next_slide" or gesture.name == "swipe_right":
            key_to_press = shortcuts.next_slide_key
            action_label = "next_slide"
        elif mapped == "prev_slide" or gesture.name == "swipe_left":
            key_to_press = shortcuts.prev_slide_key
            action_label = "prev_slide"
        elif mapped == "pause_slideshow" or gesture.name == "fist":
            key_to_press = shortcuts.pause_key
            self._slideshow_paused = True
            action_label = "pause_slideshow"
        elif mapped == "resume_slideshow" or gesture.name == "open_palm":
            key_to_press = shortcuts.pause_key if self._slideshow_paused else shortcuts.start_key
            self._slideshow_paused = False
            action_label = "resume_slideshow"

        if not key_to_press:
            return None

        self._last_action = action_label
        if not armed:
            return {
                "module": self.module_id.value,
                "action": action_label,
                "key": key_to_press,
                "ok": False,
                "paused": self._slideshow_paused,
                "laser_active": False,
                "message": f"Gesture '{gesture.name}' mapped to {action_label} ({key_to_press}) [disarmed].",
                "armed": False,
            }

        ok, msg = self._adapter.press(key_to_press)
        return {
            "module": self.module_id.value,
            "action": action_label,
            "key": key_to_press,
            "ok": ok,
            "paused": self._slideshow_paused,
            "laser_active": False,
            "message": msg,
            "armed": True,
        }

    def get_status(self) -> Dict[str, Any]:
        return {
            **super().get_status(),
            "available": self._adapter.available,
            "status_detail": self._adapter.error or "Keyboard shortcuts ready",
            "laser_active": self._laser_active,
            "paused": self._slideshow_paused,
            "last_action": self._last_action,
            "shortcuts": settings_service.get().presentation_shortcuts.model_dump(),
        }
