"""Automated tests for CameraManager lifecycle and error handling (mocked frames)."""

from __future__ import annotations

import time
import numpy as np

from app.camera.camera_config import CameraRuntimeConfig
from app.camera.camera_manager import CameraManager
from app.schemas import CameraState
from app.vision.gesture_recognition import GestureRecognitionEngine
from app.vision.hand_detector import HandDetector


class FakeCapture:
    def __init__(self, opened: bool = True, fail_after: int = 999):
        self._opened = opened
        self.fail_after = fail_after
        self.reads = 0
        self.released = False

    def isOpened(self) -> bool:
        return self._opened

    def set(self, prop, value) -> bool:
        return True

    def read(self):
        self.reads += 1
        if self.reads > self.fail_after:
            return False, None
        frame = np.zeros((240, 320, 3), dtype=np.uint8)
        return True, frame

    def release(self) -> None:
        self.released = True


class DummyDetector(HandDetector):
    def __init__(self):
        super().__init__(model_path="nonexistent.task")

    @property
    def status(self) -> str:
        return "model_missing"

    def load(self):
        return False, "mock missing model"


def test_camera_start_capture_stop_releases_device():
    cap = FakeCapture(opened=True)
    mgr = CameraManager(DummyDetector(), GestureRecognitionEngine(), capture_factory=lambda idx: cap)
    ok, msg = mgr.start(CameraRuntimeConfig(width=320, height=240, target_fps=20))
    assert ok is True
    assert mgr.state == CameraState.ACTIVE
    time.sleep(0.2)
    status = mgr.get_status()
    assert status["frame_count"] >= 1
    assert mgr.get_latest_jpeg("raw") is not None
    assert mgr.get_latest_jpeg("annotated") is not None
    assert mgr.get_latest_jpeg("landmarks") is not None
    mgr.pause()
    assert mgr.state == CameraState.PAUSED
    mgr.resume()
    assert mgr.state == CameraState.ACTIVE
    mgr.stop()
    assert mgr.state == CameraState.STOPPED
    assert cap.released is True


def test_camera_unavailable_reports_error():
    cap = FakeCapture(opened=False)
    mgr = CameraManager(DummyDetector(), GestureRecognitionEngine(), capture_factory=lambda idx: cap)
    ok, msg = mgr.start()
    assert ok is False
    assert mgr.state == CameraState.ERROR
    assert "Unable to open webcam" in msg


def test_camera_disconnect_transitions_to_error():
    cap = FakeCapture(opened=True, fail_after=0)
    mgr = CameraManager(DummyDetector(), GestureRecognitionEngine(), capture_factory=lambda idx: cap)
    ok, _ = mgr.start(CameraRuntimeConfig(target_fps=30))
    assert ok is True
    time.sleep(0.8)
    assert mgr.state == CameraState.ERROR
    assert "disconnected" in (mgr.error or "").lower()
    assert cap.released is True
