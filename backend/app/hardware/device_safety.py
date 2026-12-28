"""Smart-home hardware safety interlocks and command validation."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, Set, Tuple


HIGH_RISK_DEVICES: Set[str] = {"motor"}


@dataclass
class SafetyCheckResult:
    allowed: bool
    reason: str
    requires_confirmation: bool = False


class DeviceSafetyController:
    """Enforces safety interlocks — gestures must never bypass hardware safety."""

    def __init__(self) -> None:
        self.gas_emergency_active: bool = False
        self.physical_override_active: bool = False
        self.device_interlocks: Dict[str, str] = {}

    def update_from_esp32_status(self, status_payload: dict) -> None:
        self.gas_emergency_active = bool(status_payload.get("gas_emergency", False))
        self.physical_override_active = bool(status_payload.get("physical_override", False))
        interlocks = status_payload.get("interlocks", {})
        if isinstance(interlocks, dict):
            self.device_interlocks = {str(k): str(v) for k, v in interlocks.items()}

    def validate_command(
        self,
        device: str,
        action: str,
        confirm: bool = False,
        source: str = "gesture",
    ) -> SafetyCheckResult:
        # Emergency OFF is always allowed immediately (unless waiting for hardware ack)
        if action == "emergency_off" or device == "emergency_all":
            return SafetyCheckResult(allowed=True, reason="Emergency OFF permitted.")

        # Explicit OFF commands are always permitted for safety
        if action == "off":
            return SafetyCheckResult(allowed=True, reason="Safe OFF command permitted.")

        # Hardware gas emergency interlock blocks all unsafe ON / toggle commands
        if self.gas_emergency_active and action in ("on", "toggle"):
            return SafetyCheckResult(
                allowed=False,
                reason=(
                    "BLOCKED by gas emergency interlock. Resolve the gas hazard and clear "
                    "the device-side interlock before turning devices ON."
                ),
            )

        # Physical override prevents remote/gesture overrides
        if self.physical_override_active and source == "gesture":
            return SafetyCheckResult(
                allowed=False,
                reason="BLOCKED: physical safety override is active on the ESP32 controller.",
            )

        # Per-device interlock check
        if device in self.device_interlocks and action in ("on", "toggle"):
            return SafetyCheckResult(
                allowed=False,
                reason=f"BLOCKED by device interlock on {device}: {self.device_interlocks[device]}",
            )

        # High-risk equipment requires explicit confirmation for ON/toggle
        if device in HIGH_RISK_DEVICES and action in ("on", "toggle") and not confirm:
            return SafetyCheckResult(
                allowed=False,
                requires_confirmation=True,
                reason=f"Turning ON high-risk device '{device}' requires explicit confirmation.",
            )

        return SafetyCheckResult(allowed=True, reason="Safety checks passed.")

    def check_target_state_ack(self, requested_action: str, reported_state: str | bool | None) -> Tuple[bool, str]:
        """Never assume an OFF or emergency OFF succeeded until explicitly acknowledged."""
        if reported_state is None:
            return False, "Device did not report resulting state in acknowledgement."
        if requested_action in ("off", "emergency_off"):
            if reported_state in (False, "off", "OFF", 0, "all_off"):
                return True, "OFF state acknowledged by ESP32."
            return False, f"OFF command was NOT confirmed (reported state: {reported_state})."
        return True, f"Command acknowledged (reported state: {reported_state})."
