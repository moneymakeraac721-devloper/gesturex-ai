"""Orientation-aware normalized five-finger extension detector."""

from __future__ import annotations

from typing import Dict, Sequence

from app.schemas import FingerStates, LandmarkPoint
from app.vision.landmarks import (
    INDEX_DIP,
    INDEX_MCP,
    INDEX_PIP,
    INDEX_TIP,
    MIDDLE_DIP,
    MIDDLE_MCP,
    MIDDLE_PIP,
    MIDDLE_TIP,
    PINKY_DIP,
    PINKY_MCP,
    PINKY_PIP,
    PINKY_TIP,
    RING_DIP,
    RING_MCP,
    RING_PIP,
    RING_TIP,
    THUMB_CMC,
    THUMB_IP,
    THUMB_MCP,
    THUMB_TIP,
    WRIST,
    angle_degrees,
    distance_2d,
    palm_scale,
)


def _clamp01(value: float) -> float:
    return max(0.0, min(1.0, value))


class FingerDetector:
    """Detects thumb, index, middle, ring, and pinky states using scale-invariant geometry."""

    def detect(self, landmarks: Sequence[LandmarkPoint], handedness: str = "unknown") -> FingerStates:
        if len(landmarks) < 21:
            return FingerStates()

        scale = palm_scale(landmarks)
        wrist = landmarks[WRIST]

        def _non_thumb_state(mcp: int, pip: int, dip: int, tip: int) -> tuple[bool, float]:
            tip_dist = distance_2d(landmarks[tip], wrist) / scale
            pip_dist = distance_2d(landmarks[pip], wrist) / scale
            dip_dist = distance_2d(landmarks[dip], wrist) / scale
            pip_angle = angle_degrees(landmarks[mcp], landmarks[pip], landmarks[tip])

            ratio = tip_dist - pip_dist
            angle_score = _clamp01((pip_angle - 115.0) / 55.0)
            dist_score = _clamp01((ratio + 0.05) / 0.45)
            straight_bonus = 0.12 if tip_dist > dip_dist * 0.98 else -0.1
            confidence = _clamp01(0.55 * angle_score + 0.45 * dist_score + straight_bonus)
            is_open = (pip_angle > 140.0 and tip_dist > pip_dist * 1.04) or (
                ratio > 0.22 and pip_angle > 125.0
            )
            return is_open, round(confidence, 3)

        index_open, index_conf = _non_thumb_state(INDEX_MCP, INDEX_PIP, INDEX_DIP, INDEX_TIP)
        middle_open, middle_conf = _non_thumb_state(MIDDLE_MCP, MIDDLE_PIP, MIDDLE_DIP, MIDDLE_TIP)
        ring_open, ring_conf = _non_thumb_state(RING_MCP, RING_PIP, RING_DIP, RING_TIP)
        pinky_open, pinky_conf = _non_thumb_state(PINKY_MCP, PINKY_PIP, PINKY_DIP, PINKY_TIP)

        # Thumb detection: orientation-aware using distance to pinky_mcp, index_mcp & joint angle
        thumb_tip = landmarks[THUMB_TIP]
        thumb_ip = landmarks[THUMB_IP]
        thumb_mcp = landmarks[THUMB_MCP]
        thumb_cmc = landmarks[THUMB_CMC]
        pinky_mcp = landmarks[PINKY_MCP]
        index_mcp = landmarks[INDEX_MCP]

        tip_to_pinky = distance_2d(thumb_tip, pinky_mcp) / scale
        ip_to_pinky = distance_2d(thumb_ip, pinky_mcp) / scale
        tip_to_index_mcp = distance_2d(thumb_tip, index_mcp) / scale
        thumb_angle = angle_degrees(thumb_cmc, thumb_mcp, thumb_tip)

        # Handedness lateral check (handles palm facing camera as well as rotated palms)
        lateral_delta = thumb_tip.x - thumb_ip.x
        palm_facing = index_mcp.x < pinky_mcp.x  # Right hand palm facing camera when mirrored
        if handedness == "right":
            lateral_open = lateral_delta < -0.02 if palm_facing else lateral_delta > 0.02
        elif handedness == "left":
            lateral_open = lateral_delta > 0.02 if not palm_facing else lateral_delta < -0.02
        else:
            lateral_open = abs(lateral_delta) > 0.02

        spread_score = _clamp01((tip_to_pinky - ip_to_pinky + 0.04) / 0.30)
        away_score = _clamp01((tip_to_index_mcp - 0.35) / 0.45)
        angle_score = _clamp01((thumb_angle - 125.0) / 50.0)
        thumb_conf = _clamp01(0.42 * spread_score + 0.33 * away_score + 0.25 * angle_score)
        thumb_open = (
            (tip_to_pinky > ip_to_pinky * 1.12 and tip_to_index_mcp > 0.48)
            or (lateral_open and thumb_angle > 142.0 and tip_to_index_mcp > 0.45)
        )

        confidences: Dict[str, float] = {
            "thumb": round(thumb_conf, 3),
            "index": index_conf,
            "middle": middle_conf,
            "ring": ring_conf,
            "pinky": pinky_conf,
        }

        return FingerStates(
            thumb=bool(thumb_open),
            index=bool(index_open),
            middle=bool(middle_open),
            ring=bool(ring_open),
            pinky=bool(pinky_open),
            confidences=confidences,
        )


finger_detector = FingerDetector()
