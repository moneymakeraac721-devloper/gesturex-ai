"""Core REST endpoints: health, pairing, status, gestures, settings, analytics, emergency stop."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.schemas import (
    AppSettings,
    ArmRequest,
    GestureMappingUpdate,
    PairRequest,
    PairResponse,
    PROTOCOL_VERSION,
)
from app.services.analytics_service import analytics_service
from app.services.engine_service import engine_service
from app.services.security import require_auth, security_manager
from app.services.settings_service import settings_service
from app.services.websocket_manager import ws_manager

router = APIRouter(prefix="/api", tags=["core"])


@router.get("/health")
async def health() -> dict:
    return {
        "ok": True,
        "service": "gesturex-ai-engine",
        "protocol_version": PROTOCOL_VERSION,
        "pairing_required": True,
        "camera_state": engine_service.camera_manager.state.value,
        "model_status": engine_service.hand_detector.status,
    }


@router.post("/auth/pair", response_model=PairResponse)
async def pair_client(body: PairRequest) -> PairResponse:
    if not security_manager.verify_pairing_code(body.pairing_code):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid pairing code. Check the code displayed in the local Python engine console.",
        )
    token, expires_at, ttl = security_manager.issue_token(body.client_name)
    return PairResponse(token=token, expires_at=expires_at, ttl_seconds=ttl)


@router.get("/status")
async def get_status(_user: dict = Depends(require_auth)) -> dict:
    return engine_service.get_full_status()


@router.post("/system/arm")
async def set_arm(body: ArmRequest, _user: dict = Depends(require_auth)) -> dict:
    if not security_manager.check_and_record_command_id(body.command_id):
        raise HTTPException(status_code=409, detail="Duplicate command_id rejected.")
    ok, msg = engine_service.router.set_armed(body.armed, confirm=body.confirm)
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    await ws_manager.broadcast(
        "engine_status",
        {"armed": engine_service.router.armed, "message": msg},
    )
    return {"ok": True, "armed": engine_service.router.armed, "message": msg}


@router.post("/system/emergency-stop")
async def emergency_stop(_user: dict = Depends(require_auth)) -> dict:
    result = engine_service.trigger_emergency_stop()
    await ws_manager.broadcast("emergency_stop", result)
    if result.get("smart_home_result") is not None:
        await ws_manager.broadcast(
            "smart_home_status", engine_service.router.smart_home.client.get_cached_status()
        )
    return {"ok": True, **result}


@router.get("/gestures")
async def list_gestures(_user: dict = Depends(require_auth)) -> dict:
    s = settings_service.get()
    return {
        "available_gestures": [
            "open_palm",
            "fist",
            "one_finger",
            "two_fingers",
            "three_fingers",
            "four_fingers",
            "pinch_index",
            "pinch_middle",
            "ok_sign",
            "thumbs_up",
            "thumbs_down",
            "swipe_left",
            "swipe_right",
            "swipe_up",
            "swipe_down",
        ],
        "mappings": s.gesture_mappings,
        "recognition": s.recognition.model_dump(),
    }


@router.post("/gestures/configure")
async def configure_gestures(body: GestureMappingUpdate, _user: dict = Depends(require_auth)) -> dict:
    updated = settings_service.update_mappings(
        module_id=body.module_id.value,
        mappings=body.mappings,
        hold_duration_ms=body.hold_duration_ms,
        cooldown_ms=body.cooldown_ms,
        confidence_threshold=body.confidence_threshold,
    )
    engine_service.apply_settings()
    return {"ok": True, "mappings": updated.gesture_mappings, "recognition": updated.recognition.model_dump()}


@router.get("/settings")
async def get_settings(_user: dict = Depends(require_auth)) -> dict:
    return settings_service.get_public()


@router.put("/settings")
async def update_settings(body: AppSettings, _user: dict = Depends(require_auth)) -> dict:
    settings_service.update(body)
    engine_service.apply_settings()
    await ws_manager.broadcast("settings_updated", {"ok": True})
    return {"ok": True, "settings": settings_service.get_public()}


@router.post("/settings/reset")
async def reset_settings(_user: dict = Depends(require_auth)) -> dict:
    settings_service.reset()
    engine_service.apply_settings()
    return {"ok": True, "settings": settings_service.get_public()}


@router.get("/analytics/session")
async def get_analytics_session(_user: dict = Depends(require_auth)) -> dict:
    return analytics_service.get_summary()


@router.delete("/analytics/session")
async def clear_analytics(_user: dict = Depends(require_auth)) -> dict:
    analytics_service.clear()
    return {"ok": True, "message": "Local analytics history cleared."}
