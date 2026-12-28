"""Module 10: AI Desktop Assistant — strictly allowlisted OS shortcuts & apps (no shell commands)."""

from __future__ import annotations

from collections import deque
from typing import Any, Deque, Dict, List, Optional

from app.hardware.platform_adapters import (
    ALLOWLISTED_APPS,
    BrightnessAdapter,
    KeyboardAdapter,
    launch_allowlisted_app,
)
from app.modules.base import BaseModule
from app.schemas import GestureEvent, GestureState, HandData, ModuleId, utc_now_iso

ALLOWED_ASSISTANT_ACTIONS: Dict[str, Dict[str, Any]] = {
    "media_play_pause": {"label": "Media Play / Pause", "kind": "media", "key": "playpause", "sensitive": False},
    "media_next": {"label": "Next Track", "kind": "media", "key": "nexttrack", "sensitive": False},
    "media_prev": {"label": "Previous Track", "kind": "media", "key": "prevtrack", "sensitive": False},
    "browser_back": {"label": "Browser Back", "kind": "browser", "key": "browserback", "sensitive": False},
    "browser_forward": {"label": "Browser Forward", "kind": "browser", "key": "browserforward", "sensitive": False},
    "browser_refresh": {"label": "Browser Refresh", "kind": "browser", "key": "browserrefresh", "sensitive": False},
    "brightness_up": {"label": "Brightness +10%", "kind": "brightness", "delta": 10, "sensitive": False},
    "brightness_down": {"label": "Brightness -10%", "kind": "brightness", "delta": -10, "sensitive": False},
    **{
        k: {"label": f"Open {v['label']}", "kind": "app", "sensitive": v.get("sensitive", False)}
        for k, v in ALLOWLISTED_APPS.items()
    },
}


class DesktopAssistantModule(BaseModule):
    module_id = ModuleId.DESKTOP_ASSISTANT
    display_name = "AI Desktop Assistant"
    description = "Execute allowlisted apps, media keys, browser navigation, and supported brightness actions."
    requires_arm = True

    def __init__(
        self,
        keyboard: Optional[KeyboardAdapter] = None,
        brightness: Optional[BrightnessAdapter] = None,
    ) -> None:
        self._keyboard = keyboard or KeyboardAdapter()
        self._brightness = brightness or BrightnessAdapter()
        self._history: Deque[Dict[str, Any]] = deque(maxlen=40)

    def execute_action(
        self,
        action_id: str,
        armed: bool,
        confirm: bool = False,
        source: str = "manual",
    ) -> Dict[str, Any]:
        spec = ALLOWED_ASSISTANT_ACTIONS.get(action_id)
        if spec is None:
            return {
                "ok": False,
                "action_id": action_id,
                "message": f"Action '{action_id}' is not in the GestureX allowlist.",
            }
        if not armed:
            return {
                "ok": False,
                "action_id": action_id,
                "message": "System is DISARMED. Arm desktop automation to run assistant actions.",
            }
        if spec.get("sensitive") and not confirm:
            return {
                "ok": False,
                "action_id": action_id,
                "requires_confirmation": True,
                "message": f"Action '{spec['label']}' requires explicit confirmation.",
            }

        kind = spec["kind"]
        if kind in ("media", "browser"):
            ok, msg = self._keyboard.press(spec["key"])
        elif kind == "brightness":
            ok, msg = self._brightness.adjust(spec["delta"])
        elif kind == "app":
            ok, msg = launch_allowlisted_app(action_id)
        else:
            ok, msg = False, "Unsupported action kind."

        entry = {
            "timestamp": utc_now_iso(),
            "action_id": action_id,
            "label": spec["label"],
            "source": source,
            "ok": ok,
            "message": msg,
        }
        self._history.appendleft(entry)
        return entry

    def handle_frame(
        self,
        hands: List[HandData],
        gesture: GestureEvent,
        armed: bool,
        mappings: Dict[str, str],
    ) -> Optional[Dict[str, Any]]:
        if gesture.state != GestureState.EXECUTED:
            return None
        action_id = mappings.get(gesture.name)
        if not action_id or action_id not in ALLOWED_ASSISTANT_ACTIONS:
            return None
        res = self.execute_action(action_id, armed=armed, confirm=False, source="gesture")
        return {"module": self.module_id.value, **res}

    def get_status(self) -> Dict[str, Any]:
        return {
            **super().get_status(),
            "available": self._keyboard.available or self._brightness.available,
            "brightness_available": self._brightness.available,
            "brightness_level": self._brightness.get_brightness(),
            "brightness_error": self._brightness.error,
            "allowed_actions": [
                {"id": aid, "label": spec["label"], "kind": spec["kind"], "sensitive": spec["sensitive"]}
                for aid, spec in ALLOWED_ASSISTANT_ACTIONS.items()
            ],
            "history": list(self._history),
        }
