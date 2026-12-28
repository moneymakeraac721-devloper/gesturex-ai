"""Top-level engine coordinator tying together camera, vision, router, settings, and WebSockets."""

from __future__ import annotations

import platform
import time
from typing import Any, Dict, List

from app.camera.camera_config import CameraRuntimeConfig
from app.camera.camera_manager import CameraManager
from app.config import config
from app.schemas import GestureEvent, GestureState, HandData
from app.services.analytics_service import analytics_service
from app.services.command_router import CommandRouter
from app.services.settings_service import settings_service
from app.services.websocket_manager import ws_manager
from app.utils.logging_utils import get_logger
from app.vision.gesture_recognition import GestureRecognitionEngine
from app.vision.hand_detector import HandDetector

logger = get_logger(__name__)


class EngineService:
    """Singleton orchestrator owning the shared CV pipeline."""

    def __init__(self) -> None:
        settings = settings_service.get()
        self.hand_detector = HandDetector(
            model_path=config.model_path,
            max_hands=settings.recognition.max_hands,
            min_detection_confidence=settings.recognition.min_detection_confidence,
            min_tracking_confidence=settings.recognition.min_tracking_confidence,
        )
        self.gesture_engine = GestureRecognitionEngine(
            confidence_threshold=settings.recognition.gesture_confidence_threshold,
            hold_duration_ms=settings.recognition.hold_duration_ms,
            cooldown_ms=settings.recognition.cooldown_ms,
            pinch_threshold=settings.mouse.pinch_click_threshold,
        )
        self.camera_manager = CameraManager(self.hand_detector, self.gesture_engine)
        self.router = CommandRouter(self.gesture_engine)
        self.apply_settings()

        self._last_ws_frame_ts = 0.0
        self._last_gesture_broadcast_key = ""
        self.camera_manager.subscribe(self._on_frame)

    def apply_settings(self) -> None:
        s = settings_service.get()
        self.camera_manager.configure(
            CameraRuntimeConfig(
                camera_index=s.camera.camera_index,
                width=s.camera.width,
                height=s.camera.height,
                target_fps=s.camera.target_fps,
                preview_quality=s.camera.preview_quality,
                mirror_preview=s.camera.mirror_preview,
                performance_mode=s.camera.performance_mode,
            )
        )
        self.hand_detector.reconfigure(
            max_hands=s.recognition.max_hands,
            min_detection_confidence=s.recognition.min_detection_confidence,
            min_tracking_confidence=s.recognition.min_tracking_confidence,
        )
        self.gesture_engine.configure(
            confidence_threshold=s.recognition.gesture_confidence_threshold,
            hold_duration_ms=s.recognition.hold_duration_ms,
            cooldown_ms=s.recognition.cooldown_ms,
            pinch_threshold=s.mouse.pinch_click_threshold,
        )
        self.router.smart_home.sync_settings()

    def _on_frame(self, hands: List[HandData], gesture: GestureEvent, fps: float, frame_num: int) -> None:
        if fps > 0:
            analytics_service.record_fps(fps)

        # Route through central single-active-module router
        module_result = self.router.route_frame(hands, gesture)

        # Broadcast landmark + status packet throttled to ~25 Hz for responsive UI without flooding WS
        now = time.monotonic()
        is_executed = gesture.state == GestureState.EXECUTED
        if now - self._last_ws_frame_ts >= 0.04 or is_executed:
            self._last_ws_frame_ts = now
            ws_manager.broadcast_threadsafe(
                "tracking_update",
                {
                    "frame": frame_num,
                    "fps": round(fps, 1),
                    "hand_count": len(hands),
                    "hands": [h.model_dump(mode="json") for h in hands],
                    "gesture": gesture.model_dump(mode="json"),
                    "active_module": self.router.active_module_id.value if self.router.active_module_id else None,
                    "armed": self.router.armed,
                },
            )

        # Broadcast dedicated gesture_detected event on transitions / executed events
        gkey = f"{gesture.name}:{gesture.state.value}:{gesture.hand}"
        if gesture.name != "none" and (is_executed or gkey != self._last_gesture_broadcast_key):
            self._last_gesture_broadcast_key = gkey
            ws_manager.broadcast_threadsafe(
                "gesture_detected",
                {
                    "module": self.router.active_module_id.value if self.router.active_module_id else None,
                    "gesture": gesture.name,
                    "confidence": round(gesture.confidence, 3),
                    "state": gesture.state.value,
                    "hand": gesture.hand,
                    "is_one_shot": gesture.is_one_shot,
                    "hold_duration_ms": gesture.hold_duration_ms,
                },
            )

        if module_result is not None:
            ws_manager.broadcast_threadsafe("module_result", module_result)

    def get_full_status(self) -> Dict[str, Any]:
        cam = self.camera_manager.get_status()
        active = self.router.active_module_id.value if self.router.active_module_id else None
        return {
            "status": "connected",
            "platform": platform.system(),
            "python_version": platform.python_version(),
            "camera": cam,
            "active_module": active,
            "armed": self.router.armed,
            "emergency_stopped": self.router.emergency_stopped,
            "ws_clients": ws_manager.connection_count,
            "model_exists": self.hand_detector.model_exists,
            "model_status": self.hand_detector.status,
            "model_error": self.hand_detector.error,
        }

    def trigger_emergency_stop(self) -> Dict[str, Any]:
        """Unified emergency stop path shared by REST and WebSocket endpoints."""
        result = self.router.emergency_stop()
        sh_res = None
        sh_status = self.router.smart_home.client.get_cached_status()
        if sh_status.get("configured") and sh_status.get("connection_status") == "CONNECTED":
            sh_res = self.router.smart_home.client.send_command(
                device="emergency_all",
                action="emergency_off",
                command_id=result["command_id"],
                confirm=True,
                source="emergency_stop",
            )
        return {**result, "smart_home_result": sh_res}

    def shutdown(self) -> None:
        logger.info("Shutting down GestureX AI engine...")
        self.router.emergency_stop()
        self.camera_manager.stop()
        self.hand_detector.close()


engine_service = EngineService()
