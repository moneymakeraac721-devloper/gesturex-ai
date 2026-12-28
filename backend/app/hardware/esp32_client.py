"""Configurable authenticated ESP32 smart-home client with strict acknowledgement tracking."""

from __future__ import annotations

import ipaddress
import threading
import time
from collections import deque
from typing import Any, Deque, Dict, List, Optional
from urllib.parse import urlparse

import httpx

from app.config import config
from app.hardware.device_safety import DeviceSafetyController
from app.schemas import SmartHomeCommandStatus, utc_now_iso
from app.utils.logging_utils import get_logger

logger = get_logger(__name__)


def validate_esp32_url(raw_url: str) -> tuple[bool, str]:
    """Ensures ESP32 endpoint uses http/https and points to a safe configured host."""
    url = raw_url.strip()
    if not url:
        return False, "ESP32 base URL is not configured."
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        return False, "ESP32 URL must use http:// or https://."
    host = (parsed.hostname or "").lower()
    if not host:
        return False, "ESP32 URL must include a valid host or IP address."
    if host in ("metadata.google.internal", "metadata"):
        return False, "Cloud metadata hostnames are blocked for security."
    # Block self-SSRF loop back to the GestureX engine itself
    if host in ("127.0.0.1", "localhost", "::1") and (parsed.port or (443 if parsed.scheme == "https" else 80)) == config.port:
        return False, "ESP32 URL cannot point to the GestureX engine port."
    # Block link-local metadata endpoints to prevent SSRF
    try:
        ip = ipaddress.ip_address(host)
        if ip.is_link_local or ip.is_unspecified:
            return False, "Link-local and unspecified addresses are blocked for security."
    except ValueError:
        # Hostname like esp32.local is acceptable
        pass
    return True, "ok"


class ESP32Client:
    """Communicates with an ESP32 controller over authenticated HTTP (MQTT documented adapter)."""

    def __init__(self, transport: Optional[httpx.BaseTransport] = None) -> None:
        self._transport = transport
        self._lock = threading.RLock()
        self.safety = DeviceSafetyController()
        self.base_url: str = ""
        self.auth_token: str = ""
        self.protocol: str = "http"
        self.timeout_seconds: float = 4.0

        self.connection_status: SmartHomeCommandStatus = SmartHomeCommandStatus.DISCONNECTED
        self.last_command_status: SmartHomeCommandStatus = SmartHomeCommandStatus.DISCONNECTED
        self.last_error: Optional[str] = None
        self.last_seen_at: Optional[str] = None
        self.devices: Dict[str, Any] = {
            "light": None,
            "fan": None,
            "motor": None,
            "exhaust_fan": None,
        }
        self._history: Deque[Dict[str, Any]] = deque(maxlen=50)
        self._processed_command_ids: Dict[str, float] = {}

    def configure(
        self,
        base_url: str,
        auth_token: str = "",
        protocol: str = "http",
        timeout_seconds: float = 4.0,
    ) -> None:
        with self._lock:
            new_url = base_url.strip().rstrip("/")
            if new_url != self.base_url:
                self.connection_status = SmartHomeCommandStatus.DISCONNECTED
                self.last_command_status = SmartHomeCommandStatus.DISCONNECTED
                self.last_seen_at = None
                self.devices = {k: None for k in self.devices}
                self.safety.gas_emergency_active = False
                self.safety.physical_override_active = False
                self.safety.device_interlocks = {}
            self.base_url = new_url
            if auth_token:
                self.auth_token = auth_token.strip()
            self.protocol = protocol.lower() if protocol in ("http", "mqtt") else "http"
            self.timeout_seconds = max(1.0, min(15.0, float(timeout_seconds)))
            if not self.base_url:
                self.connection_status = SmartHomeCommandStatus.DISCONNECTED
                self.last_error = "ESP32 endpoint is not configured."

    def _headers(self) -> Dict[str, str]:
        headers = {"Content-Type": "application/json", "Accept": "application/json"}
        if self.auth_token:
            headers["Authorization"] = f"Bearer {self.auth_token}"
            headers["X-Device-Token"] = self.auth_token
        return headers

    def _make_client(self) -> httpx.Client:
        return httpx.Client(timeout=self.timeout_seconds, transport=self._transport)

    def fetch_status(self) -> Dict[str, Any]:
        with self._lock:
            if self.protocol == "mqtt":
                self.connection_status = SmartHomeCommandStatus.DISCONNECTED
                self.last_error = (
                    "MQTT transport adapter requires installing 'paho-mqtt' and configuring a broker. "
                    "Switch to HTTP or configure an MQTT broker bridge."
                )
                return self.get_cached_status()

            valid, reason = validate_esp32_url(self.base_url)
            if not valid:
                self.connection_status = SmartHomeCommandStatus.DISCONNECTED
                self.last_error = reason
                return self.get_cached_status()

            url = f"{self.base_url}/status"
            try:
                with self._make_client() as client:
                    resp = client.get(url, headers=self._headers())
                resp.raise_for_status()
                payload = resp.json()
                self.safety.update_from_esp32_status(payload)
                if isinstance(payload.get("devices"), dict):
                    for key in ("light", "fan", "motor", "exhaust_fan"):
                        if key in payload["devices"]:
                            self.devices[key] = payload["devices"][key]
                self.connection_status = SmartHomeCommandStatus.CONNECTED
                self.last_error = None
                self.last_seen_at = utc_now_iso()
            except httpx.TimeoutException:
                self.connection_status = SmartHomeCommandStatus.DISCONNECTED
                self.last_error = f"Timed out contacting ESP32 at {self.base_url} after {self.timeout_seconds:.1f}s."
            except httpx.HTTPStatusError as exc:
                self.connection_status = SmartHomeCommandStatus.FAILED
                self.last_error = f"ESP32 returned HTTP {exc.response.status_code}."
            except Exception as exc:
                self.connection_status = SmartHomeCommandStatus.DISCONNECTED
                self.last_error = f"Cannot reach ESP32 at {self.base_url}: {exc}"
            return self.get_cached_status()

    def send_command(
        self,
        device: str,
        action: str,
        command_id: str,
        confirm: bool = False,
        source: str = "manual",
    ) -> Dict[str, Any]:
        with self._lock:
            now = time.monotonic()
            # Prune replay cache (> 2 min)
            self._processed_command_ids = {
                k: v for k, v in self._processed_command_ids.items() if now - v < 120.0
            }
            if command_id in self._processed_command_ids:
                return {
                    "ok": False,
                    "status": SmartHomeCommandStatus.FAILED.value,
                    "command_id": command_id,
                    "device": device,
                    "action": action,
                    "message": "Duplicate command_id rejected (replay protection).",
                }

            safety_result = self.safety.validate_command(
                device=device, action=action, confirm=confirm, source=source
            )
            if not safety_result.allowed:
                record = {
                    "timestamp": utc_now_iso(),
                    "command_id": command_id,
                    "device": device,
                    "action": action,
                    "source": source,
                    "status": SmartHomeCommandStatus.FAILED.value,
                    "message": safety_result.reason,
                    "requires_confirmation": safety_result.requires_confirmation,
                }
                self._history.appendleft(record)
                self.last_command_status = SmartHomeCommandStatus.FAILED
                return {"ok": False, **record}

            valid, reason = validate_esp32_url(self.base_url)
            if self.protocol == "mqtt" or not valid:
                msg = (
                    "ESP32 MQTT adapter not active."
                    if self.protocol == "mqtt"
                    else reason
                )
                record = {
                    "timestamp": utc_now_iso(),
                    "command_id": command_id,
                    "device": device,
                    "action": action,
                    "source": source,
                    "status": SmartHomeCommandStatus.DISCONNECTED.value,
                    "message": msg,
                }
                self._history.appendleft(record)
                self.connection_status = SmartHomeCommandStatus.DISCONNECTED
                self.last_command_status = SmartHomeCommandStatus.DISCONNECTED
                return {"ok": False, **record}

            # Record pending command and execute with timeout
            self._processed_command_ids[command_id] = now
            self.last_command_status = SmartHomeCommandStatus.COMMAND_PENDING
            pending_record = {
                "timestamp": utc_now_iso(),
                "command_id": command_id,
                "device": device,
                "action": action,
                "source": source,
                "status": SmartHomeCommandStatus.COMMAND_PENDING.value,
                "message": "Command sent; awaiting ESP32 acknowledgement.",
            }
            self._history.appendleft(pending_record)

            url = f"{self.base_url}/command"
            body = {
                "command_id": command_id,
                "device": device,
                "action": action,
                "source": source,
                "timestamp": utc_now_iso(),
            }
            try:
                with self._make_client() as client:
                    resp = client.post(url, json=body, headers=self._headers())
                resp.raise_for_status()
                data = resp.json()
                self.safety.update_from_esp32_status(data)
                if not data.get("acknowledged", False):
                    msg = data.get("message") or "ESP32 did not acknowledge command execution."
                    pending_record["status"] = SmartHomeCommandStatus.FAILED.value
                    pending_record["message"] = msg
                    self.last_command_status = SmartHomeCommandStatus.FAILED
                    return {"ok": False, **pending_record}

                reported_state = data.get("state")
                ack_ok, ack_msg = self.safety.check_target_state_ack(action, reported_state)
                if not ack_ok:
                    pending_record["status"] = SmartHomeCommandStatus.FAILED.value
                    pending_record["message"] = ack_msg
                    self.last_command_status = SmartHomeCommandStatus.FAILED
                    return {"ok": False, **pending_record}

                if device == "emergency_all":
                    for k in list(self.devices.keys()):
                        self.devices[k] = False
                elif device in self.devices:
                    self.devices[device] = reported_state

                self.connection_status = SmartHomeCommandStatus.CONNECTED
                self.last_command_status = SmartHomeCommandStatus.ACKNOWLEDGED
                self.last_error = None
                self.last_seen_at = utc_now_iso()
                pending_record["status"] = SmartHomeCommandStatus.ACKNOWLEDGED.value
                pending_record["message"] = ack_msg
                return {"ok": True, **pending_record, "state": reported_state}
            except httpx.TimeoutException:
                msg = f"Command timed out after {self.timeout_seconds:.1f}s (execution NOT confirmed)."
                pending_record["status"] = SmartHomeCommandStatus.FAILED.value
                pending_record["message"] = msg
                self.connection_status = SmartHomeCommandStatus.DISCONNECTED
                self.last_command_status = SmartHomeCommandStatus.FAILED
                self.last_error = msg
                return {"ok": False, **pending_record}
            except httpx.HTTPStatusError as exc:
                msg = f"ESP32 rejected command with HTTP {exc.response.status_code}."
                pending_record["status"] = SmartHomeCommandStatus.FAILED.value
                pending_record["message"] = msg
                self.last_command_status = SmartHomeCommandStatus.FAILED
                self.last_error = msg
                return {"ok": False, **pending_record}
            except Exception as exc:
                msg = f"Failed to reach ESP32: {exc}"
                pending_record["status"] = SmartHomeCommandStatus.FAILED.value
                pending_record["message"] = msg
                self.connection_status = SmartHomeCommandStatus.DISCONNECTED
                self.last_command_status = SmartHomeCommandStatus.FAILED
                self.last_error = msg
                return {"ok": False, **pending_record}

    def get_cached_status(self) -> Dict[str, Any]:
        with self._lock:
            return {
                "connection_status": self.connection_status.value,
                "last_command_status": self.last_command_status.value,
                "protocol": self.protocol,
                "base_url": self.base_url,
                "configured": bool(self.base_url),
                "has_auth_token": bool(self.auth_token),
                "timeout_seconds": self.timeout_seconds,
                "last_error": self.last_error,
                "last_seen_at": self.last_seen_at,
                "gas_emergency": self.safety.gas_emergency_active,
                "physical_override": self.safety.physical_override_active,
                "interlocks": dict(self.safety.device_interlocks),
                "devices": dict(self.devices),
                "history": list(self._history)[:25],
            }
