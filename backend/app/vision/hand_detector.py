"""MediaPipe Tasks Vision Hand Landmarker wrapper (compatible with MediaPipe 1.0+)."""

from __future__ import annotations

import threading
import time
from pathlib import Path
from typing import List, Optional, Tuple

import numpy as np

from app.config import config
from app.schemas import HandData, LandmarkPoint
from app.utils.logging_utils import get_logger
from app.vision.finger_detector import finger_detector
from app.vision.landmarks import (
    MIDDLE_TIP,
    INDEX_TIP,
    THUMB_TIP,
    compute_bbox,
    distance_2d,
)

logger = get_logger(__name__)


class HandDetector:
    """Thread-safe wrapper around mediapipe.tasks.python.vision.HandLandmarker."""

    def __init__(
        self,
        model_path: Optional[Path] = None,
        max_hands: int = 2,
        min_detection_confidence: float = 0.6,
        min_tracking_confidence: float = 0.5,
    ) -> None:
        self._model_path = Path(model_path or config.model_path)
        self._max_hands = max(1, min(2, int(max_hands)))
        self._min_detection_confidence = float(min_detection_confidence)
        self._min_tracking_confidence = float(min_tracking_confidence)
        self._landmarker = None
        self._mp = None
        self._lock = threading.Lock()
        self._last_timestamp_ms = 0
        self._status = "uninitialized"
        self._error: Optional[str] = None

    @property
    def model_path(self) -> Path:
        return self._model_path

    @property
    def model_exists(self) -> bool:
        return self._model_path.exists() and self._model_path.stat().st_size > 10_000

    @property
    def status(self) -> str:
        if self._landmarker is not None:
            return "ready"
        if not self.model_exists:
            return "model_missing"
        return self._status

    @property
    def error(self) -> Optional[str]:
        return self._error

    def load(self) -> Tuple[bool, str]:
        with self._lock:
            if self._landmarker is not None:
                return True, "Hand Landmarker already loaded."
            if not self.model_exists:
                self._status = "model_missing"
                self._error = (
                    f"MediaPipe model not found at {self._model_path}. "
                    "See backend/models/README.md for download instructions."
                )
                return False, self._error

            try:
                import mediapipe as mp
                from mediapipe.tasks import python as mp_python
                from mediapipe.tasks.python import vision as mp_vision

                options = mp_vision.HandLandmarkerOptions(
                    base_options=mp_python.BaseOptions(model_asset_path=str(self._model_path)),
                    running_mode=mp_vision.RunningMode.VIDEO,
                    num_hands=self._max_hands,
                    min_hand_detection_confidence=self._min_detection_confidence,
                    min_hand_presence_confidence=self._min_detection_confidence,
                    min_tracking_confidence=self._min_tracking_confidence,
                )
                self._landmarker = mp_vision.HandLandmarker.create_from_options(options)
                self._mp = mp
                self._last_timestamp_ms = 0
                self._status = "ready"
                self._error = None
                logger.info(
                    "Loaded MediaPipe HandLandmarker (model=%s, max_hands=%d)",
                    self._model_path,
                    self._max_hands,
                )
                return True, "Hand Landmarker ready."
            except Exception as exc:
                self._landmarker = None
                self._status = "error"
                self._error = f"Failed to initialize MediaPipe HandLandmarker: {exc}"
                logger.error(self._error)
                return False, self._error

    def reconfigure(
        self,
        max_hands: Optional[int] = None,
        min_detection_confidence: Optional[float] = None,
        min_tracking_confidence: Optional[float] = None,
    ) -> None:
        changed = False
        if max_hands is not None and max(1, min(2, int(max_hands))) != self._max_hands:
            self._max_hands = max(1, min(2, int(max_hands)))
            changed = True
        if min_detection_confidence is not None and abs(min_detection_confidence - self._min_detection_confidence) > 0.01:
            self._min_detection_confidence = float(min_detection_confidence)
            changed = True
        if min_tracking_confidence is not None and abs(min_tracking_confidence - self._min_tracking_confidence) > 0.01:
            self._min_tracking_confidence = float(min_tracking_confidence)
            changed = True
        if changed and self._landmarker is not None:
            self.close()
            self.load()

    def detect(self, rgb_frame: np.ndarray, timestamp_ms: Optional[int] = None) -> List[HandData]:
        if self._landmarker is None or self._mp is None:
            return []
        ts = timestamp_ms if timestamp_ms is not None else int(time.monotonic() * 1000)
        with self._lock:
            if ts <= self._last_timestamp_ms:
                ts = self._last_timestamp_ms + 1
            self._last_timestamp_ms = ts
            mp_image = self._mp.Image(image_format=self._mp.ImageFormat.SRGB, data=rgb_frame)
            result = self._landmarker.detect_for_video(mp_image, ts)

        hands: List[HandData] = []
        if not result.hand_landmarks:
            return hands

        for idx, lm_list in enumerate(result.hand_landmarks):
            handedness_str = "unknown"
            score = 0.0
            if result.handedness and idx < len(result.handedness) and result.handedness[idx]:
                cat = result.handedness[idx][0]
                label = (getattr(cat, "category_name", "") or "").lower()
                if label in ("left", "right"):
                    handedness_str = label
                score = float(getattr(cat, "score", 0.0))

            points = [
                LandmarkPoint(x=round(float(lm.x), 5), y=round(float(lm.y), 5), z=round(float(lm.z), 5))
                for lm in lm_list
            ]
            fstates = finger_detector.detect(points, handedness=handedness_str)
            bbox = compute_bbox(points)
            pinch_idx = distance_2d(points[THUMB_TIP], points[INDEX_TIP]) if len(points) >= 21 else 1.0
            pinch_mid = distance_2d(points[THUMB_TIP], points[MIDDLE_TIP]) if len(points) >= 21 else 1.0

            hands.append(
                HandData(
                    handedness=handedness_str,  # type: ignore[arg-type]
                    score=round(score, 3),
                    landmarks=points,
                    finger_states=fstates,
                    bbox=bbox,
                    pinch_thumb_index=round(pinch_idx, 4),
                    pinch_thumb_middle=round(pinch_mid, 4),
                )
            )
        return hands

    def close(self) -> None:
        with self._lock:
            if self._landmarker is not None:
                try:
                    self._landmarker.close()
                except Exception:
                    pass
                self._landmarker = None
                self._status = "closed"
