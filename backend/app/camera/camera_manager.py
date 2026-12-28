"""Central single-owner webcam capture manager.

Modules MUST NOT open cv2.VideoCapture directly; they subscribe to processed
hand/gesture outputs produced by the single CameraManager instance.
"""

from __future__ import annotations

import platform
import threading
import time
from typing import Callable, List, Optional

import cv2
import numpy as np

from app.camera.camera_config import CameraRuntimeConfig
from app.camera.frame_processor import FrameProcessor
from app.schemas import CameraState, GestureEvent, HandData
from app.utils.logging_utils import get_logger
from app.vision.gesture_recognition import GestureRecognitionEngine
from app.vision.hand_detector import HandDetector

logger = get_logger(__name__)


def _default_capture_factory(index: int):
    # Prefer DirectShow on Windows for faster open and cleaner release
    if platform.system() == "Windows":
        cap = cv2.VideoCapture(index, cv2.CAP_DSHOW)
        if cap.isOpened():
            return cap
        cap.release()
    return cv2.VideoCapture(index)


FrameCallback = Callable[[List[HandData], GestureEvent, float, int], None]


class CameraManager:
    """Thread-safe shared webcam capture, inference, and preview manager."""

    def __init__(
        self,
        hand_detector: HandDetector,
        gesture_engine: GestureRecognitionEngine,
        capture_factory: Optional[Callable[[int], object]] = None,
    ) -> None:
        self._detector = hand_detector
        self._gesture_engine = gesture_engine
        self._capture_factory = capture_factory or _default_capture_factory
        self._runtime = CameraRuntimeConfig()

        self._lock = threading.RLock()
        self._state: CameraState = CameraState.STOPPED
        self._error: Optional[str] = None
        self._cap = None
        self._thread: Optional[threading.Thread] = None
        self._stop_event = threading.Event()
        self._paused = False

        self._fps: float = 0.0
        self._frame_count: int = 0
        self._dropped_frames: int = 0
        self._latest_raw: Optional[np.ndarray] = None
        self._latest_hands: List[HandData] = []
        self._latest_gesture: GestureEvent = GestureEvent()
        self._latest_jpegs: dict[str, bytes] = {}
        self._last_encode_ts: dict[str, float] = {}
        self._callbacks: List[FrameCallback] = []
        self._preview_mode: str = "annotated"

    def subscribe(self, callback: FrameCallback) -> None:
        with self._lock:
            if callback not in self._callbacks:
                self._callbacks.append(callback)

    def unsubscribe(self, callback: FrameCallback) -> None:
        with self._lock:
            if callback in self._callbacks:
                self._callbacks.remove(callback)

    def configure(self, cfg: CameraRuntimeConfig) -> None:
        with self._lock:
            self._runtime = cfg

    def set_preview_mode(self, mode: str) -> None:
        if mode in ("raw", "annotated", "landmarks"):
            with self._lock:
                self._preview_mode = mode

    @property
    def state(self) -> CameraState:
        with self._lock:
            return self._state

    @property
    def error(self) -> Optional[str]:
        with self._lock:
            return self._error

    @property
    def fps(self) -> float:
        with self._lock:
            return round(self._fps, 1)

    def get_status(self) -> dict:
        with self._lock:
            return {
                "state": self._state.value,
                "error": self._error,
                "fps": round(self._fps, 1),
                "frame_count": self._frame_count,
                "dropped_frames": self._dropped_frames,
                "hand_count": len(self._latest_hands),
                "camera_index": self._runtime.camera_index,
                "width": self._runtime.width,
                "height": self._runtime.height,
                "target_fps": self._runtime.target_fps,
                "paused": self._paused,
                "preview_mode": self._preview_mode,
                "model_status": self._detector.status,
                "model_error": self._detector.error,
                "model_path": str(self._detector.model_path),
            }

    def get_latest_jpeg(self, mode: str = "annotated") -> Optional[bytes]:
        if mode not in ("raw", "annotated", "landmarks"):
            mode = "annotated"
        with self._lock:
            raw = self._latest_raw
            hands = list(self._latest_hands)
            gesture = self._latest_gesture
            fps = self._fps
            quality = self._runtime.preview_quality
            cached = self._latest_jpegs.get(mode)
            cached_ts = self._last_encode_ts.get(mode, 0.0)
        if cached is not None and time.monotonic() - cached_ts < 0.04:
            return cached
        if raw is None:
            return None
        if mode == "raw":
            frame = raw
        elif mode == "landmarks":
            frame = FrameProcessor.draw_overlay(raw, hands, gesture, fps=fps, landmarks_only=True)
        else:
            frame = FrameProcessor.draw_overlay(raw, hands, gesture, fps=fps, landmarks_only=False)
        jpeg = FrameProcessor.encode_jpeg(frame, quality=quality)
        if jpeg is not None:
            with self._lock:
                self._latest_jpegs[mode] = jpeg
                self._last_encode_ts[mode] = time.monotonic()
        return jpeg

    def start(self, cfg: Optional[CameraRuntimeConfig] = None) -> tuple[bool, str]:
        with self._lock:
            if self._state in (CameraState.ACTIVE, CameraState.STARTING):
                return True, "Camera is already active."
            if cfg is not None:
                self._runtime = cfg
            self._state = CameraState.STARTING
            self._error = None
            self._paused = False
            self._stop_event.clear()

        # Attempt to open camera device
        try:
            cap = self._capture_factory(self._runtime.camera_index)
            if cap is None or not cap.isOpened():
                msg = (
                    f"Unable to open webcam index {self._runtime.camera_index}. "
                    "Verify the camera is connected, not used by another application, "
                    "and camera permissions are granted."
                )
                self._set_error(msg)
                return False, msg

            cap.set(cv2.CAP_PROP_FRAME_WIDTH, float(self._runtime.width))
            cap.set(cv2.CAP_PROP_FRAME_HEIGHT, float(self._runtime.height))
            cap.set(cv2.CAP_PROP_FPS, float(self._runtime.target_fps))
            # Minimize internal buffer latency where supported
            try:
                cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
            except Exception:
                pass
        except Exception as exc:
            msg = f"Webcam initialization failed: {exc}"
            self._set_error(msg)
            return False, msg

        # Load MediaPipe Hand Landmarker (warn clearly if missing, still allow raw camera preview!)
        model_ok, model_msg = self._detector.load()
        if not model_ok:
            logger.warning("Camera started without hand tracking model: %s", model_msg)

        with self._lock:
            self._cap = cap
            self._state = CameraState.ACTIVE
            self._frame_count = 0
            self._dropped_frames = 0
            self._fps = 0.0
            self._latest_jpegs.clear()
            self._thread = threading.Thread(target=self._capture_loop, name="GestureX-Camera", daemon=True)
            self._thread.start()

        if model_ok:
            return True, f"Camera {self._runtime.camera_index} started with hand tracking."
        return True, f"Camera started (raw preview only). {model_msg}"

    def pause(self) -> None:
        with self._lock:
            if self._state == CameraState.ACTIVE:
                self._paused = True
                self._state = CameraState.PAUSED
                self._gesture_engine.reset()

    def resume(self) -> None:
        with self._lock:
            if self._state == CameraState.PAUSED:
                self._paused = False
                self._state = CameraState.ACTIVE

    def stop(self) -> None:
        self._stop_event.set()
        thread = self._thread
        if thread is not None and thread.is_alive() and thread is not threading.current_thread():
            thread.join(timeout=2.5)
        with self._lock:
            self._release_capture_locked()
            self._state = CameraState.STOPPED
            self._paused = False
            self._fps = 0.0
            self._latest_hands = []
            self._latest_gesture = GestureEvent()
            self._latest_raw = None
            self._latest_jpegs.clear()
            self._last_encode_ts.clear()
            self._thread = None
            self._gesture_engine.reset()

    def _set_error(self, message: str) -> None:
        with self._lock:
            self._release_capture_locked()
            self._state = CameraState.ERROR
            self._error = message
            self._fps = 0.0

    def _release_capture_locked(self) -> None:
        if self._cap is not None:
            try:
                self._cap.release()
            except Exception:
                pass
            self._cap = None

    def _capture_loop(self) -> None:
        consecutive_failures = 0
        fps_window_start = time.monotonic()
        fps_frames = 0

        while not self._stop_event.is_set():
            loop_start = time.monotonic()
            with self._lock:
                cap = self._cap
                paused = self._paused
                runtime = self._runtime
                callbacks = list(self._callbacks)

            if cap is None:
                break

            if paused:
                time.sleep(0.05)
                continue

            try:
                ok, frame = cap.read()
            except Exception as exc:
                self._set_error(f"Camera read exception: {exc}")
                break

            if not ok or frame is None:
                consecutive_failures += 1
                self._dropped_frames += 1
                if consecutive_failures >= 15:
                    self._set_error(
                        "Webcam disconnected or stopped returning frames. "
                        "Check the USB/camera connection and restart the camera."
                    )
                    break
                time.sleep(0.03)
                continue

            consecutive_failures = 0
            bgr_display, rgb_infer = FrameProcessor.prepare_frame(
                frame, mirror=runtime.mirror_preview, scale=runtime.processing_scale
            )

            hands: List[HandData] = []
            if self._detector.status == "ready":
                try:
                    hands = self._detector.detect(rgb_infer)
                except Exception as exc:
                    logger.warning("Hand detection error on frame: %s", exc)

            gesture = self._gesture_engine.process(hands)

            fps_frames += 1
            now = time.monotonic()
            elapsed = now - fps_window_start
            if elapsed >= 0.5:
                measured_fps = fps_frames / elapsed
                fps_window_start = now
                fps_frames = 0
                with self._lock:
                    self._fps = measured_fps

            with self._lock:
                self._latest_raw = bgr_display
                self._latest_hands = hands
                self._latest_gesture = gesture
                self._frame_count += 1
                self._latest_jpegs.clear()
                self._last_encode_ts.clear()
                current_fps = self._fps
                frame_num = self._frame_count

            for cb in callbacks:
                try:
                    cb(hands, gesture, current_fps, frame_num)
                except Exception as exc:
                    logger.debug("Camera subscriber callback error: %s", exc)

            # Throttle slightly to match target FPS and keep laptop CPU cool
            spent = time.monotonic() - loop_start
            target_interval = 1.0 / max(5, runtime.target_fps)
            sleep_for = target_interval - spent
            if sleep_for > 0.001:
                time.sleep(sleep_for)
            elif spent > target_interval * 2.5:
                # Frame processing is slower than target -> yield briefly to prevent starving event loop
                self._dropped_frames += 1
                time.sleep(0.002)

        with self._lock:
            self._release_capture_locked()
            if self._state != CameraState.ERROR:
                self._state = CameraState.STOPPED
            self._fps = 0.0
