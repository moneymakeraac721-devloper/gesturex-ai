"""Normalized rule-based static gesture classifier."""

from __future__ import annotations

from typing import Tuple

from app.schemas import HandData
from app.vision.landmarks import MIDDLE_MCP, THUMB_TIP, WRIST, distance_2d, palm_scale


ONE_SHOT_GESTURES = {
    "swipe_left",
    "swipe_right",
    "swipe_up",
    "swipe_down",
    "pinch_middle",
    "three_fingers",
}


class GestureClassifier:
    """Classifies static hand poses from finger states and normalized pinch distances."""

    def __init__(self, pinch_threshold: float = 0.055) -> None:
        self.pinch_threshold = pinch_threshold

    def classify_static(self, hand: HandData) -> Tuple[str, float]:
        if len(hand.landmarks) < 21:
            return "none", 0.0

        fs = hand.finger_states
        scale = palm_scale(hand.landmarks)

        # Scale-normalized pinch distances
        pinch_idx_norm = hand.pinch_thumb_index / scale if scale > 0 else 1.0
        pinch_mid_norm = hand.pinch_thumb_middle / scale if scale > 0 else 1.0
        pinch_ratio_thresh = max(0.24, min(0.55, self.pinch_threshold * 6.0))

        # 1. Pinch detection (high priority for interactive controls)
        if pinch_idx_norm < pinch_ratio_thresh and (fs.middle or fs.ring or fs.pinky):
            conf = max(0.65, min(0.99, 1.0 - (pinch_idx_norm / (pinch_ratio_thresh * 1.6))))
            return "ok_sign" if (fs.middle and fs.ring and fs.pinky) else "pinch_index", round(conf, 3)

        if pinch_idx_norm < pinch_ratio_thresh:
            conf = max(0.65, min(0.98, 1.0 - (pinch_idx_norm / (pinch_ratio_thresh * 1.6))))
            return "pinch_index", round(conf, 3)

        if pinch_mid_norm < pinch_ratio_thresh:
            conf = max(0.62, min(0.97, 1.0 - (pinch_mid_norm / (pinch_ratio_thresh * 1.6))))
            return "pinch_middle", round(conf, 3)

        # 2. Finger-count combinations
        t, i, m, r, p = fs.thumb, fs.index, fs.middle, fs.ring, fs.pinky
        avg_conf = (
            sum(fs.confidences.values()) / max(1, len(fs.confidences))
            if fs.confidences
            else hand.score
        )
        base_conf = round(max(0.5, min(0.98, 0.5 * hand.score + 0.5 * avg_conf)), 3)

        count = sum([t, i, m, r, p])
        if count == 0:
            return "fist", max(0.75, base_conf)

        if count == 5:
            return "open_palm", max(0.78, base_conf)

        if t and not (i or m or r or p):
            # Distinguish thumbs_up vs generic thumb
            if hand.landmarks[THUMB_TIP].y < hand.landmarks[MIDDLE_MCP].y:
                return "thumbs_up", max(0.72, base_conf)
            return "thumbs_down", max(0.70, base_conf)

        if i and not (m or r or p) and not t:
            return "one_finger", max(0.78, base_conf)

        if i and m and not (r or p) and not t:
            return "two_fingers", max(0.78, base_conf)

        if i and m and r and not p and not t:
            return "three_fingers", max(0.75, base_conf)

        if i and m and r and p and not t:
            return "four_fingers", max(0.78, base_conf)

        if t and i and not (m or r or p):
            # L-shape / pointing with thumb out
            return "one_finger", max(0.68, base_conf * 0.92)

        if t and i and m and not (r or p):
            return "three_fingers", max(0.68, base_conf * 0.92)

        if t and i and m and r and not p:
            return "four_fingers", max(0.68, base_conf * 0.92)

        # Fallback: report finger count
        count_map = {1: "one_finger", 2: "two_fingers", 3: "three_fingers", 4: "four_fingers"}
        if count in count_map:
            return count_map[count], round(base_conf * 0.8, 3)

        return "none", 0.0
