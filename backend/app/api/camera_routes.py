"""Camera control and authenticated MJPEG preview stream endpoints."""

from __future__ import annotations

import asyncio

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import StreamingResponse

from app.camera.camera_config import CameraRuntimeConfig
from app.schemas import CameraStartRequest
from app.services.engine_service import engine_service
from app.services.security import require_auth, require_stream_auth
from app.services.settings_service import settings_service
from app.services.websocket_manager import ws_manager

router = APIRouter(prefix="/api/camera", tags=["camera"])


@router.get("/status")
async def camera_status(_user: dict = Depends(require_auth)) -> dict:
    return engine_service.camera_manager.get_status()


@router.post("/start")
async def camera_start(body: CameraStartRequest | None = None, _user: dict = Depends(require_auth)) -> dict:
    cam_cfg = settings_service.get().camera
    runtime = CameraRuntimeConfig(
        camera_index=body.camera_index if body and body.camera_index is not None else cam_cfg.camera_index,
        width=body.width if body and body.width is not None else cam_cfg.width,
        height=body.height if body and body.height is not None else cam_cfg.height,
        target_fps=body.target_fps if body and body.target_fps is not None else cam_cfg.target_fps,
        preview_quality=cam_cfg.preview_quality,
        mirror_preview=cam_cfg.mirror_preview,
        performance_mode=cam_cfg.performance_mode,
    )
    ok, msg = engine_service.camera_manager.start(runtime)
    status_payload = engine_service.camera_manager.get_status()
    await ws_manager.broadcast("engine_status", {"camera": status_payload, "message": msg})
    if not ok:
        raise HTTPException(status_code=503, detail=msg)
    return {"ok": True, "message": msg, "camera": status_payload}


@router.post("/stop")
async def camera_stop(_user: dict = Depends(require_auth)) -> dict:
    engine_service.camera_manager.stop()
    status_payload = engine_service.camera_manager.get_status()
    await ws_manager.broadcast("engine_status", {"camera": status_payload, "message": "Camera stopped."})
    return {"ok": True, "camera": status_payload}


@router.post("/pause")
async def camera_pause(_user: dict = Depends(require_auth)) -> dict:
    engine_service.camera_manager.pause()
    return {"ok": True, "camera": engine_service.camera_manager.get_status()}


@router.post("/resume")
async def camera_resume(_user: dict = Depends(require_auth)) -> dict:
    engine_service.camera_manager.resume()
    return {"ok": True, "camera": engine_service.camera_manager.get_status()}


@router.get("/stream")
async def camera_stream(
    request: Request,
    mode: str = Query(default="annotated", pattern="^(raw|annotated|landmarks)$"),
    _user: dict = Depends(require_stream_auth),
) -> StreamingResponse:
    """Controlled MJPEG stream of the shared CameraManager output."""

    async def generator():
        while True:
            if await request.is_disconnected():
                break
            if engine_service.camera_manager.state.value not in ("active", "paused"):
                break
            jpeg = engine_service.camera_manager.get_latest_jpeg(mode=mode)
            if jpeg is not None:
                yield (
                    b"--frame\r\n"
                    b"Content-Type: image/jpeg\r\n"
                    b"Cache-Control: no-store\r\n\r\n" + jpeg + b"\r\n"
                )
            await asyncio.sleep(0.045)

    return StreamingResponse(
        generator(),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={"Cache-Control": "no-store"},
    )
