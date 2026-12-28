"""Authenticated WebSocket endpoint /ws/gesture with origin check and heartbeat."""

from __future__ import annotations

import asyncio
import json
import time

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.services.engine_service import engine_service
from app.services.security import security_manager
from app.services.websocket_manager import ws_manager
from app.utils.logging_utils import get_logger

logger = get_logger(__name__)
router = APIRouter()


@router.websocket("/ws/gesture")
async def gesture_websocket(ws: WebSocket) -> None:
    origin = ws.headers.get("origin")
    if not security_manager.is_origin_allowed(origin):
        await ws.close(code=4403, reason="Origin not allowed")
        return

    token = ws.query_params.get("token")
    payload = security_manager.verify_token(token) if token else None
    await ws.accept()

    # Allow first-message auth handshake if token wasn't passed in query string
    if payload is None:
        try:
            raw = await asyncio.wait_for(ws.receive_text(), timeout=5.0)
            msg = json.loads(raw)
            if isinstance(msg, dict) and msg.get("type") == "auth":
                payload = security_manager.verify_token(msg.get("token"))
        except Exception:
            payload = None

    if payload is None:
        await ws_manager.send_personal(
            ws,
            "error",
            {"code": "unauthorized", "message": "Valid pairing token required for WebSocket stream."},
        )
        await ws.close(code=4401, reason="Unauthorized")
        return

    await ws_manager.connect(ws)
    await ws_manager.send_personal(ws, "engine_status", engine_service.get_full_status())

    last_vk_ts = 0.0
    try:
        while True:
            try:
                raw = await asyncio.wait_for(ws.receive_text(), timeout=30.0)
            except asyncio.TimeoutError:
                await ws_manager.send_personal(ws, "heartbeat", {"ok": True})
                continue

            try:
                data = json.loads(raw)
            except Exception:
                await ws_manager.send_personal(
                    ws, "error", {"code": "invalid_json", "message": "Malformed JSON message."}
                )
                continue

            if not isinstance(data, dict):
                await ws_manager.send_personal(
                    ws, "error", {"code": "invalid_payload", "message": "Expected JSON object."}
                )
                continue

            msg_type = data.get("type")
            if msg_type == "ping":
                await ws_manager.send_personal(ws, "pong", {"ok": True})
            elif msg_type == "emergency_stop":
                res = engine_service.trigger_emergency_stop()
                await ws_manager.broadcast("emergency_stop", res)
                if res.get("smart_home_result") is not None:
                    await ws_manager.broadcast(
                        "smart_home_status",
                        engine_service.router.smart_home.client.get_cached_status(),
                    )
            elif msg_type == "get_status":
                await ws_manager.send_personal(ws, "engine_status", engine_service.get_full_status())
            elif msg_type == "vk_char":
                now_mono = time.monotonic()
                if now_mono - last_vk_ts < 0.04:
                    await ws_manager.send_personal(
                        ws, "error", {"code": "rate_limited", "message": "Keystroke rate limit exceeded."}
                    )
                    continue
                ch = data.get("char", "")
                if not isinstance(ch, str) or len(ch) != 1:
                    await ws_manager.send_personal(
                        ws, "command_ack", {"module": "virtual_keyboard", "ok": False, "message": "Expected single character."}
                    )
                    continue
                last_vk_ts = now_mono
                ok, msg_txt = engine_service.router.virtual_keyboard.send_external_char(
                    ch, armed=engine_service.router.armed
                )
                await ws_manager.send_personal(
                    ws, "command_ack", {"module": "virtual_keyboard", "ok": ok, "message": msg_txt}
                )
            else:
                await ws_manager.send_personal(
                    ws,
                    "error",
                    {"code": "unsupported_message", "message": f"Unknown WS message type: {msg_type}"},
                )
    except WebSocketDisconnect:
        pass
    except Exception as exc:
        logger.debug("WebSocket loop error: %s", exc)
    finally:
        ws_manager.disconnect(ws)
