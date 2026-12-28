"""Smart Home (ESP32) REST endpoints with safety interlocks and ack tracking."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from app.schemas import SmartHomeCommandRequest
from app.services.analytics_service import analytics_service
from app.services.engine_service import engine_service
from app.services.security import require_auth
from app.services.websocket_manager import ws_manager

router = APIRouter(prefix="/api/smart-home", tags=["smart-home"])


@router.get("/status")
async def smart_home_status(probe: bool = False, _user: dict = Depends(require_auth)) -> dict:
    client = engine_service.router.smart_home.client
    if probe:
        return client.fetch_status()
    return client.get_cached_status()


@router.post("/command")
async def smart_home_command(body: SmartHomeCommandRequest, _user: dict = Depends(require_auth)) -> dict:
    res = engine_service.router.smart_home.client.send_command(
        device=body.device,
        action=body.action,
        command_id=body.command_id,
        confirm=body.confirm,
        source="manual",
    )
    analytics_service.record_command(
        "smart_home",
        f"{body.device}:{body.action}",
        bool(res.get("ok")),
        str(res.get("message", "")),
    )
    await ws_manager.broadcast("smart_home_status", engine_service.router.smart_home.client.get_cached_status())
    if not res.get("ok"):
        status_code = 409 if res.get("requires_confirmation") else 400
        if res.get("status") == "DISCONNECTED":
            status_code = 503
        raise HTTPException(status_code=status_code, detail=res)
    return res
