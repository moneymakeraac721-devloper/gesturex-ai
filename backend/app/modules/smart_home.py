"""Module 06: Smart Home Gesture Control (ESP32 adapter with strict safety interlocks)."""

from __future__ import annotations

import uuid
from typing import Any, Dict, List, Optional

from app.hardware.esp32_client import ESP32Client
from app.modules.base import BaseModule
from app.schemas import GestureEvent, GestureState, HandData, ModuleId
from app.services.analytics_service import analytics_service
from app.services.settings_service import settings_service


class SmartHomeModule(BaseModule):
    module_id = ModuleId.SMART_HOME
    display_name = "Smart Home Control"
    description = "Control ESP32-connected devices with acknowledgement tracking and gas safety interlocks."
    requires_arm = True

    def __init__(self, client: Optional[ESP32Client] = None) -> None:
        self.client = client or ESP32Client()
        self.sync_settings()

    def sync_settings(self) -> None:
        sh = settings_service.get().smart_home
        self.client.configure(
            base_url=sh.base_url,
            auth_token=sh.auth_token,
            protocol=sh.protocol,
            timeout_seconds=sh.timeout_seconds,
        )

    def handle_frame(
        self,
        hands: List[HandData],
        gesture: GestureEvent,
        armed: bool,
        mappings: Dict[str, str],
    ) -> Optional[Dict[str, Any]]:
        if gesture.state != GestureState.EXECUTED:
            return None

        mapping_to_cmd = {
            "toggle_light": ("light", "toggle"),
            "toggle_fan": ("fan", "toggle"),
            "toggle_motor": ("motor", "toggle"),
            "toggle_exhaust_fan": ("exhaust_fan", "toggle"),
            "emergency_off": ("emergency_all", "emergency_off"),
        }
        mapped_action = mappings.get(gesture.name)
        if mapped_action not in mapping_to_cmd:
            return None

        device, action = mapping_to_cmd[mapped_action]
        cmd_id = f"gst-{uuid.uuid4().hex[:12]}"

        # Emergency OFF works even when disarmed for safety!
        if action != "emergency_off" and not armed:
            return {
                "module": self.module_id.value,
                "ok": False,
                "device": device,
                "action": action,
                "command_id": cmd_id,
                "status": "FAILED",
                "message": "Disarmed — arm control before sending gesture smart-home commands.",
            }

        res = self.client.send_command(
            device=device,
            action=action,
            command_id=cmd_id,
            confirm=False,  # High-risk motor ON never auto-confirmed by gesture
            source="gesture",
        )
        analytics_service.record_command(
            self.module_id.value,
            f"{device}:{action}",
            bool(res.get("ok")),
            str(res.get("message", "")),
        )
        return {"module": self.module_id.value, **res}

    def get_status(self) -> Dict[str, Any]:
        cached = self.client.get_cached_status()
        return {
            **super().get_status(),
            "available": cached["configured"],
            "status_detail": cached["last_error"] or cached["connection_status"],
            "smart_home": cached,
        }
