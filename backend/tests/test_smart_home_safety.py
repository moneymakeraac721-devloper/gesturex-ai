"""Automated tests for ESP32 smart-home safety interlocks, ack checks, and timeouts."""

from __future__ import annotations

import httpx

from app.hardware.esp32_client import ESP32Client, validate_esp32_url


def test_validate_esp32_url_blocks_link_local():
    ok, _ = validate_esp32_url("http://169.254.169.254/latest")
    assert ok is False
    ok2, _ = validate_esp32_url("http://192.168.1.42")
    assert ok2 is True


def test_gas_emergency_blocks_on_but_allows_emergency_off():
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/status":
            return httpx.Response(200, json={"gas_emergency": True, "devices": {"light": False}})
        return httpx.Response(200, json={"acknowledged": True, "state": "all_off"})

    client = ESP32Client(transport=httpx.MockTransport(handler))
    client.configure("http://192.168.1.50", auth_token="secret-token")
    status = client.fetch_status()
    assert status["connection_status"] == "CONNECTED"
    assert status["gas_emergency"] is True

    # ON blocked by gas interlock
    res_on = client.send_command("light", "on", command_id="cmd-on-1", confirm=True, source="gesture")
    assert res_on["ok"] is False
    assert "gas emergency" in res_on["message"].lower()

    # Emergency OFF allowed and acknowledged
    res_off = client.send_command("emergency_all", "emergency_off", command_id="cmd-eoff-1", source="manual")
    assert res_off["ok"] is True
    assert res_off["status"] == "ACKNOWLEDGED"


def test_motor_on_requires_confirmation_and_off_requires_ack():
    def handler(request: httpx.Request) -> httpx.Response:
        # Simulate unconfirmed OFF state (still ON!)
        return httpx.Response(200, json={"acknowledged": True, "state": True})

    client = ESP32Client(transport=httpx.MockTransport(handler))
    client.configure("http://192.168.1.50")

    res_motor = client.send_command("motor", "on", command_id="cmd-m-1", confirm=False)
    assert res_motor["ok"] is False
    assert res_motor.get("requires_confirmation") is True

    # OFF MUST fail if device reports state=True
    res_off = client.send_command("light", "off", command_id="cmd-off-1")
    assert res_off["ok"] is False
    assert "NOT confirmed" in res_off["message"]


def test_timeout_and_replay_protection():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timeout")

    client = ESP32Client(transport=httpx.MockTransport(handler))
    client.configure("http://192.168.1.50", timeout_seconds=1.0)
    res1 = client.send_command("light", "off", command_id="cmd-dup-1")
    assert res1["ok"] is False
    assert "timed out" in res1["message"].lower()

    # Duplicate command_id rejected
    res2 = client.send_command("light", "off", command_id="cmd-dup-1")
    assert res2["ok"] is False
    assert "duplicate" in res2["message"].lower()
