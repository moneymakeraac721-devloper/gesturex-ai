"""FastAPI application entrypoint for GestureX AI Local Engine."""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app import __version__
from app.api.camera_routes import router as camera_router
from app.api.module_routes import router as module_router
from app.api.routes import router as core_router
from app.api.sign_language_routes import router as sign_router
from app.api.smart_home_routes import router as smart_home_router
from app.api.websocket import router as ws_router
from app.config import config
from app.services.engine_service import engine_service
from app.services.security import security_manager
from app.services.websocket_manager import ws_manager
from app.utils.logging_utils import configure_logging, get_logger

configure_logging(config.log_level)
logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    ws_manager.bind_loop(asyncio.get_running_loop())
    logger.info("=" * 64)
    logger.info("GestureX AI Local Engine v%s starting on http://%s:%d", __version__, config.host, config.port)
    logger.info("Allowed origins: %s", ", ".join(config.allowed_origins))
    logger.info("MediaPipe model: %s (exists=%s)", config.model_path, engine_service.hand_detector.model_exists)
    logger.info("LOCAL PAIRING CODE: %s", security_manager.pairing_code)
    logger.info("Default automation state: DISARMED")
    logger.info("=" * 64)
    try:
        yield
    finally:
        engine_service.shutdown()


app = FastAPI(
    title="GestureX AI Local Engine",
    description="Local-first FastAPI computer vision and hand gesture control engine.",
    version=__version__,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Device-Token"],
)

@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")
    return response


app.include_router(core_router)
app.include_router(camera_router)
app.include_router(module_router)
app.include_router(smart_home_router)
app.include_router(sign_router)
app.include_router(ws_router)
