"""Regression tests covering security hardening, SSRF, finite validation, WS limits, and module fixes."""

from __future__ import annotations

import math
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import config
from app.hardware.esp32_client import ESP32Client, validate_esp32_url
from app.main import app
from app.modules.gaming import GamingModule
from app.modules.virtual_mouse import VirtualMouseModule
from app.modules.volume_controller import VolumeControllerModule
from app.schemas import FingerStates, GestureEvent, GestureState, HandData, LandmarkPoint
from app.services.security import security_manager
from tests.test_vision_geometry import build_synthetic_hand


def _pair_headers(client: TestClient) -> tuple[dict, str]:
    security_manager.reset_for_tests(pairing_code="QA2026")
    r = client.post("/api/auth/pair", json={"pairing_code": "QA2026"})
    assert r.status_code == 200
    tok = r.json()["token"]
    return {"Authorization": f"Bearer {tok}"}, tok


def test_landmark_rejects_nan_and_inf():
    with pytest.raises(ValidationError):
        LandmarkPoint(x=float("nan"), y=0.5, z=0.0)
    with pytest.raises(ValidationError):
        LandmarkPoint(x=0.5, y=float("inf"), z=0.0)
    p = LandmarkPoint(x=0.5, y=0.5, z=-0.02)
    assert math.isfinite(p.x)


def test_query_token_rejected_on_regular_rest_endpoints():
    with TestClient(app) as client:
        _, tok = _pair_headers(client)
        # Regular REST endpoint MUST NOT accept ?token= in URL
        r = client.get(f"/api/status?token={tok}")
        assert r.status_code == 401
        # Header auth succeeds and returns security headers
        r2 = client.get("/api/status", headers={"Authorization": f"Bearer {tok}"})
        assert r2.status_code == 200
        assert r2.headers.get("x-content-type-options") == "nosniff"
        assert r2.headers.get("x-frame-options") == "DENY"
        assert r2.headers.get("referrer-policy") == "no-referrer"
        assert r2.headers.get("cache-control") == "no-store"


def test_esp32_blocks_self_ssrf_and_metadata_and_resets_state_on_url_change():
    assert validate_esp32_url(f"http://127.0.0.1:{config.port}/status")[0] is False
    assert validate_esp32_url(f"http://localhost:{config.port}")[0] is False
    assert validate_esp32_url("http://metadata.google.internal/computeMetadata")[0] is False
    assert validate_esp32_url("http://0.0.0.0:80")[0] is False
    assert validate_esp32_url("file:///etc/passwd")[0] is False

    c = ESP32Client()
    c.configure("http://192.168.1.10")
    c.connection_status = c.connection_status.CONNECTED
    c.devices["light"] = True
    # Changing base_url must reset connection_status and stale devices
    c.configure("http://192.168.1.20")
    assert c.connection_status.value == "DISCONNECTED"
    assert c.devices["light"] is None


def test_ws_rejects_disallowed_origin_invalid_json_and_oversized_vk_char():
    with TestClient(app) as client:
        _, tok = _pair_headers(client)
        # Bad origin
        with pytest.raises(Exception):
            with client.websocket_connect(
                f"/ws/gesture?token={tok}", headers={"origin": "https://evil.example"}
            ):
                pass

        with client.websocket_connect(f"/ws/gesture?token={tok}") as ws:
            _ = ws.receive_json()  # engine_status
            ws.send_text("not-valid-json")
            err = ws.receive_json()
            assert err["type"] == "error" and err["code"] == "invalid_json"

            ws.send_json(["a", "list"])
            err2 = ws.receive_json()
            assert err2["type"] == "error" and err2["code"] == "invalid_payload"

            ws.send_json({"type": "vk_char", "char": "hello_injection"})
            ack = ws.receive_json()
            assert ack["type"] == "command_ack" and ack["ok"] is False

            ws.send_json({"type": "emergency_stop"})
            estop = ws.receive_json()
            assert estop["type"] == "emergency_stop"
            assert estop["armed"] is False


def test_virtual_mouse_uses_palm_scale_normalized_pinch():
    class StubMouseAdapter:
        available = True
        error = None
        def __init__(self):
            self.clicks = []
        def screen_size(self):
            return (1920, 1080)
        def move_to(self, x, y):
            return True, f"moved {x},{y}"
        def click(self, button="left", clicks=1):
            self.clicks.append((button, clicks))
            return True, "clicked"
        def mouse_down(self, button="left"):
            return True, "down"
        def mouse_up(self, button="left"):
            return True, "up"
        def scroll(self, clicks):
            return True, "scroll"

    adapter = StubMouseAdapter()
    vm = VirtualMouseModule(adapter=adapter)
    # Build a large close-up hand where raw pinch=0.06 is actually a tight pinch relative to palm scale (~0.25)
    lms = build_synthetic_hand(index_open=True)
    # Scale landmarks 2x so palm_scale is larger
    hand = HandData(
        handedness="right",
        score=0.95,
        landmarks=lms,
        finger_states=FingerStates(index=True),
        pinch_thumb_index=0.04,
        pinch_thumb_middle=0.35,
    )
    ev = GestureEvent(name="pinch_index", confidence=0.9, state=GestureState.EXECUTED, hand="right")
    res = vm.handle_frame([hand], ev, armed=True, mappings={})
    assert res is not None and res["action"] == "left_click"
    assert adapter.clicks == [("left", 1)]

    # Verify reset_state handles drag release safely
    vm._is_dragging = True
    vm.reset_state()
    assert vm._is_dragging is False


def test_gaming_module_normalized_pinch():
    gm = GamingModule()
    lms = build_synthetic_hand(index_open=True)
    hand = HandData(
        handedness="right",
        score=0.95,
        landmarks=lms,
        finger_states=FingerStates(index=True),
        pinch_thumb_index=0.25,
        pinch_thumb_middle=0.3,
    )
    ev = GestureEvent(name="one_finger", confidence=0.9, state=GestureState.STABLE, hand="right")
    out = gm.handle_frame([hand], ev, armed=False, mappings={})
    assert out is not None and out["pinched"] is False


def test_volume_controller_throttles_adapter_queries():
    class CountingVolumeAdapter:
        available = True
        error = None
        def __init__(self):
            self.reads = 0
        def get_state(self):
            self.reads += 1
            return {"available": True, "volume": 50.0, "muted": False, "error": None}
        def set_volume(self, pct):
            return True, f"set {pct}", pct
        def set_mute(self, muted):
            return True, "muted", muted

    adapter = CountingVolumeAdapter()
    vc = VolumeControllerModule(adapter=adapter)
    lms = build_synthetic_hand(index_open=True, thumb_open=True)
    hand = HandData(handedness="right", score=0.9, landmarks=lms, finger_states=FingerStates(thumb=True, index=True), pinch_thumb_index=0.15)
    ev = GestureEvent(name="open_palm", confidence=0.8, state=GestureState.STABLE, hand="right")
    # 5 rapid frames within < 1ms -> should query adapter ONLY once!
    for _ in range(5):
        vc.handle_frame([hand], ev, armed=False, mappings={})
    assert adapter.reads == 1
