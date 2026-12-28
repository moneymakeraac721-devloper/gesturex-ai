"""Module 09: AI Virtual Keyboard — browser keyboard with explicit opt-in for external typing."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.hardware.platform_adapters import KeyboardAdapter
from app.modules.base import BaseModule
from app.schemas import GestureEvent, GestureState, HandData, ModuleId
from app.vision.landmarks import INDEX_TIP


class VirtualKeyboardModule(BaseModule):
    module_id = ModuleId.VIRTUAL_KEYBOARD
    display_name = "AI Virtual Keyboard"
    description = "On-screen QWERTY keyboard with pinch/dwell selection and opt-in external typing."
    requires_arm = False  # Browser-only by default; external OS typing requires explicit opt-in + ARMED

    def __init__(self, adapter: Optional[KeyboardAdapter] = None) -> None:
        self._adapter = adapter or KeyboardAdapter()
        self.external_typing_enabled: bool = False

    def reset_state(self) -> None:
        # Safety: reset external typing opt-in on deactivation/emergency stop
        self.external_typing_enabled = False

    def set_external_typing(self, enabled: bool, confirm: bool = False) -> tuple[bool, str]:
        if enabled and not confirm:
            return False, "Explicit confirmation required before enabling typing into external applications."
        self.external_typing_enabled = bool(enabled)
        return True, (
            "External OS typing enabled (still requires ARM)."
            if self.external_typing_enabled
            else "External OS typing disabled (browser preview only)."
        )

    def send_external_char(self, ch: str, armed: bool) -> tuple[bool, str]:
        if not self.external_typing_enabled:
            return False, "External typing is disabled."
        if not armed:
            return False, "System is DISARMED."
        if ch == "\n":
            return self._adapter.press("enter")
        if ch == "\b":
            return self._adapter.press("backspace")
        return self._adapter.type_single_char(ch)

    def handle_frame(
        self,
        hands: List[HandData],
        gesture: GestureEvent,
        armed: bool,
        mappings: Dict[str, str],
    ) -> Optional[Dict[str, Any]]:
        if not hands or len(hands[0].landmarks) < 21:
            return None
        tip = hands[0].landmarks[INDEX_TIP]
        action = None
        if gesture.state == GestureState.EXECUTED:
            if gesture.name == "pinch_index":
                action = "select"
            elif gesture.name == "open_palm":
                action = "space"
            elif gesture.name == "two_fingers":
                action = "backspace"
        return {
            "module": self.module_id.value,
            "pointer": {"x": round(tip.x, 4), "y": round(tip.y, 4)},
            "gesture": gesture.name,
            "action": action,
            "external_typing_enabled": self.external_typing_enabled,
        }

    def get_status(self) -> Dict[str, Any]:
        return {
            **super().get_status(),
            "external_typing_enabled": self.external_typing_enabled,
            "status_detail": "External typing ON" if self.external_typing_enabled else "Browser-only mode (safe)",
        }
