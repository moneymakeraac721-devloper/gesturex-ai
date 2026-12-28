"""Landmark constants and normalized geometry helpers."""

from __future__ import annotations

import math
from typing import List, Sequence, Tuple

from app.schemas import LandmarkPoint

# MediaPipe canonical 21-point hand indices
WRIST = 0
THUMB_CMC, THUMB_MCP, THUMB_IP, THUMB_TIP = 1, 2, 3, 4
INDEX_MCP, INDEX_PIP, INDEX_DIP, INDEX_TIP = 5, 6, 7, 8
MIDDLE_MCP, MIDDLE_PIP, MIDDLE_DIP, MIDDLE_TIP = 9, 10, 11, 12
RING_MCP, RING_PIP, RING_DIP, RING_TIP = 13, 14, 15, 16
PINKY_MCP, PINKY_PIP, PINKY_DIP, PINKY_TIP = 17, 18, 19, 20

FINGERTIP_INDICES = {THUMB_TIP, INDEX_TIP, MIDDLE_TIP, RING_TIP, PINKY_TIP}

# Canonical connections (synced with MediaPipe HandLandmarksConnections.HAND_CONNECTIONS)
DEFAULT_HAND_CONNECTIONS: List[Tuple[int, int]] = [
    (0, 1), (1, 2), (2, 3), (3, 4),
    (0, 5), (5, 6), (6, 7), (7, 8),
    (5, 9), (9, 10), (10, 11), (11, 12),
    (9, 13), (13, 14), (14, 15), (15, 16),
    (13, 17), (17, 18), (18, 19), (19, 20),
    (0, 17),
]


def _load_mediapipe_connections() -> List[Tuple[int, int]]:
    try:
        from mediapipe.tasks.python import vision as mp_vision

        conns = mp_vision.HandLandmarksConnections.HAND_CONNECTIONS
        return [(int(c.start), int(c.end)) for c in conns]
    except Exception:
        return list(DEFAULT_HAND_CONNECTIONS)


HAND_CONNECTIONS: List[Tuple[int, int]] = _load_mediapipe_connections()


def distance_2d(a: LandmarkPoint, b: LandmarkPoint) -> float:
    return math.hypot(a.x - b.x, a.y - b.y)


def distance_3d(a: LandmarkPoint, b: LandmarkPoint) -> float:
    return math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2)


def angle_degrees(a: LandmarkPoint, b: LandmarkPoint, c: LandmarkPoint) -> float:
    """Returns angle ABC in degrees (vertex at b)."""
    v1x, v1y, v1z = a.x - b.x, a.y - b.y, a.z - b.z
    v2x, v2y, v2z = c.x - b.x, c.y - b.y, c.z - b.z
    n1 = math.sqrt(v1x * v1x + v1y * v1y + v1z * v1z)
    n2 = math.sqrt(v2x * v2x + v2y * v2y + v2z * v2z)
    if n1 < 1e-6 or n2 < 1e-6:
        return 0.0
    cos_val = (v1x * v2x + v1y * v2y + v1z * v2z) / (n1 * n2)
    cos_val = max(-1.0, min(1.0, cos_val))
    return math.degrees(math.acos(cos_val))


def palm_scale(landmarks: Sequence[LandmarkPoint]) -> float:
    """Scale-invariant hand size reference using wrist->middle_mcp and knuckle span."""
    if len(landmarks) < 21:
        return 1.0
    wrist_to_mid = distance_2d(landmarks[WRIST], landmarks[MIDDLE_MCP])
    knuckle_span = distance_2d(landmarks[INDEX_MCP], landmarks[PINKY_MCP])
    scale = (wrist_to_mid + knuckle_span) * 0.5
    return max(scale, 1e-4)


def compute_bbox(landmarks: Sequence[LandmarkPoint]) -> List[float]:
    if not landmarks:
        return [0.0, 0.0, 0.0, 0.0]
    xs = [lm.x for lm in landmarks]
    ys = [lm.y for lm in landmarks]
    return [
        round(max(0.0, min(xs)), 4),
        round(max(0.0, min(ys)), 4),
        round(min(1.0, max(xs)), 4),
        round(min(1.0, max(ys)), 4),
    ]


def normalize_landmarks_for_ml(landmarks: Sequence[LandmarkPoint]) -> List[float]:
    """Translates origin to wrist and normalizes by palm scale (63-dim feature vector)."""
    if len(landmarks) != 21:
        raise ValueError("Expected exactly 21 landmarks")
    wrist = landmarks[WRIST]
    scale = palm_scale(landmarks)
    features: List[float] = []
    for lm in landmarks:
        features.append((lm.x - wrist.x) / scale)
        features.append((lm.y - wrist.y) / scale)
        features.append((lm.z - wrist.z) / scale)
    return features
