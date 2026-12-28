"""Automated API, auth pairing, WebSocket, and integration tests using FastAPI TestClient."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.security import security_manager


@pytest.fixture
def client():
    security_manager.reset_for_tests(pairing_code="TEST99")
    with TestClient(app) as c:
        yield c


def _pair_headers(client: TestClient) -> tuple[dict, str]:
    r = client.post("/api/auth/pair", json={"pairing_code": "TEST99", "client_name": "pytest"})
    assert r.status_code == 200
    token = r.json()["token"]
    return {"Authorization": f"Bearer {token}"}, token


def test_health_is_public_and_protected_routes_require_auth(client: TestClient):
    h = client.get("/api/health")
    assert h.status_code == 200
    assert h.json()["ok"] is True

    assert client.get("/api/status").status_code == 401
    assert client.get("/api/modules").status_code == 401

    bad = client.post("/api/auth/pair", json={"pairing_code": "WRONG1"})
    assert bad.status_code == 403


def test_module_activation_arm_emergency_stop_and_analytics(client: TestClient):
    headers, _ = _pair_headers(client)

    mods = client.get("/api/modules", headers=headers)
    assert mods.status_code == 200
    assert len(mods.json()["modules"]) == 10
    assert mods.json()["armed"] is False

    # Activate air_drawing
    act = client.post("/api/modules/activate", json={"module_id": "air_drawing", "command_id": "c-act-1"}, headers=headers)
    assert act.status_code == 200
    assert act.json()["active_module"] == "air_drawing"

    # Duplicate command_id rejected
    dup = client.post("/api/modules/activate", json={"module_id": "air_drawing", "command_id": "c-act-1"}, headers=headers)
    assert dup.status_code == 409

    # Reject arbitrary non-allowlisted desktop assistant command
    bad_da = client.post(
        "/api/modules/desktop-assistant/action",
        json={"action_id": "rm_rf_everything", "confirm": True},
        headers=headers,
    )
    assert bad_da.status_code == 400

    # Emergency stop resets module & armed state
    estop = client.post("/api/system/emergency-stop", headers=headers)
    assert estop.status_code == 200
    assert estop.json()["armed"] is False
    assert estop.json()["active_module"] is None

    # Analytics endpoint returns real structure
    an = client.get("/api/analytics/session", headers=headers)
    assert an.status_code == 200
    assert "total_gesture_events" in an.json()


def test_websocket_auth_and_ping(client: TestClient):
    headers, token = _pair_headers(client)
    assert headers

    with client.websocket_connect(f"/ws/gesture?token={token}") as ws:
        status_msg = ws.receive_json()
        assert status_msg["type"] == "engine_status"
        assert status_msg["version"] == 1
        ws.send_json({"type": "ping"})
        pong = ws.receive_json()
        assert pong["type"] == "pong"
