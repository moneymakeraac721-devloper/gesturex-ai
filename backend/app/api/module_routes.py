"""Module activation, configuration, and allowlisted action endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from app.schemas import (
    DesktopAssistantActionRequest,
    ModuleActivateRequest,
    PresentationConfigRequest,
    VirtualKeyboardConfigRequest,
)
from app.services.analytics_service import analytics_service
from app.services.engine_service import engine_service
from app.services.security import require_auth, security_manager
from app.services.settings_service import settings_service
from app.services.websocket_manager import ws_manager

router = APIRouter(prefix="/api/modules", tags=["modules"])


@router.get("")
async def list_modules(_user: dict = Depends(require_auth)) -> dict:
    active = engine_service.router.active_module_id
    return {
        "active_module": active.value if active else None,
        "armed": engine_service.router.armed,
        "modules": engine_service.router.list_modules(),
    }


@router.post("/activate")
async def activate_module(body: ModuleActivateRequest, _user: dict = Depends(require_auth)) -> dict:
    if not security_manager.check_and_record_command_id(body.command_id):
        raise HTTPException(status_code=409, detail="Duplicate command_id rejected.")
    ok, msg = engine_service.router.activate(body.module_id)
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    await ws_manager.broadcast(
        "active_module",
        {
            "active_module": body.module_id.value,
            "armed": engine_service.router.armed,
            "message": msg,
        },
    )
    return {"ok": True, "active_module": body.module_id.value, "message": msg}


@router.post("/deactivate")
async def deactivate_module(_user: dict = Depends(require_auth)) -> dict:
    msg = engine_service.router.deactivate()
    await ws_manager.broadcast(
        "active_module",
        {"active_module": None, "armed": engine_service.router.armed, "message": msg},
    )
    return {"ok": True, "active_module": None, "message": msg}


@router.post("/presentation/shortcuts")
async def update_presentation_shortcuts(
    body: PresentationConfigRequest, _user: dict = Depends(require_auth)
) -> dict:
    current = settings_service.get()
    current.presentation_shortcuts = body
    settings_service.update(current)
    return {"ok": True, "shortcuts": body.model_dump()}


@router.post("/virtual-keyboard/external-typing")
async def configure_virtual_keyboard(
    body: VirtualKeyboardConfigRequest, _user: dict = Depends(require_auth)
) -> dict:
    ok, msg = engine_service.router.virtual_keyboard.set_external_typing(
        enabled=body.external_typing_enabled, confirm=body.confirm
    )
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    return {"ok": True, "external_typing_enabled": body.external_typing_enabled, "message": msg}


@router.post("/desktop-assistant/action")
async def desktop_assistant_action(
    body: DesktopAssistantActionRequest, _user: dict = Depends(require_auth)
) -> dict:
    if not security_manager.check_and_record_command_id(body.command_id):
        raise HTTPException(status_code=409, detail="Duplicate command_id rejected.")
    res = engine_service.router.desktop_assistant.execute_action(
        action_id=body.action_id,
        armed=engine_service.router.armed,
        confirm=body.confirm,
        source="manual",
    )
    analytics_service.record_command("desktop_assistant", body.action_id, bool(res.get("ok")), str(res.get("message", "")))
    if not res.get("ok"):
        code = 409 if res.get("requires_confirmation") else 400
        raise HTTPException(status_code=code, detail=res)
    await ws_manager.broadcast("command_ack", {"module": "desktop_assistant", **res})
    return res
