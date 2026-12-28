"""Central gesture recognition engine with UNKNOWN -> DETECTED -> STABLE -> EXECUTED -> COOLDOWN state machine."""

from __future__ import annotations

import time
from typing import List, Optional

from app.schemas import GestureEvent, GestureState, HandData
from app.vision.gesture_classifier import GestureClassifier, ONE_SHOT_GESTURES
from app.vision.gesture_smoothing import SwipeDetector
from app.vision.landmarks import MIDDLE_MCP, WRIST


class GestureRecognitionEngine:
    """Shared recognition pipeline with temporal stability, hold duration, and cooldown."""

    def __init__(
        self,
        confidence_threshold: float = 0.65,
        hold_duration_ms: int = 280,
        cooldown_ms: int = 650,
        pinch_threshold: float = 0.055,
    ) -> None:
        self.confidence_threshold = confidence_threshold
        self.hold_duration_ms = hold_duration_ms
        self.cooldown_ms = cooldown_ms
        self.classifier = GestureClassifier(pinch_threshold=pinch_threshold)
        self.swipe_detector = SwipeDetector(cooldown_seconds=max(0.45, cooldown_ms / 1000.0))

        self._state: GestureState = GestureState.UNKNOWN
        self._candidate_name: str = "none"
        self._candidate_hand: str = "unknown"
        self._candidate_conf: float = 0.0
        self._detected_since: float = 0.0
        self._executed_gesture: str = "none"
        self._cooldown_until: float = 0.0
        self._one_shot_consumed: bool = False

    def configure(
        self,
        confidence_threshold: Optional[float] = None,
        hold_duration_ms: Optional[int] = None,
        cooldown_ms: Optional[int] = None,
        pinch_threshold: Optional[float] = None,
    ) -> None:
        if confidence_threshold is not None:
            self.confidence_threshold = max(0.15, min(0.98, float(confidence_threshold)))
        if hold_duration_ms is not None:
            self.hold_duration_ms = max(50, min(3000, int(hold_duration_ms)))
        if cooldown_ms is not None:
            self.cooldown_ms = max(100, min(5000, int(cooldown_ms)))
            self.swipe_detector.cooldown_seconds = max(0.4, self.cooldown_ms / 1000.0)
        if pinch_threshold is not None:
            self.classifier.pinch_threshold = max(0.02, min(0.15, float(pinch_threshold)))

    def reset(self) -> None:
        self._state = GestureState.UNKNOWN
        self._candidate_name = "none"
        self._candidate_hand = "unknown"
        self._candidate_conf = 0.0
        self._detected_since = 0.0
        self._executed_gesture = "none"
        self._cooldown_until = 0.0
        self._one_shot_consumed = False
        self.swipe_detector.reset()

    def process(self, hands: List[HandData], now: Optional[float] = None) -> GestureEvent:
        ts = now if now is not None else time.monotonic()

        if not hands:
            self.swipe_detector.reset()
            if ts < self._cooldown_until:
                return GestureEvent(
                    name=self._executed_gesture,
                    confidence=0.0,
                    state=GestureState.COOLDOWN,
                    hand="unknown",
                )
            self._state = GestureState.UNKNOWN
            self._candidate_name = "none"
            self._one_shot_consumed = False
            return GestureEvent(name="none", confidence=0.0, state=GestureState.UNKNOWN, hand="unknown")

        # Prioritize primary hand (first hand; if 2 hands expose metadata for scaling)
        primary = hands[0]
        hand_label = "both" if len(hands) >= 2 else primary.handedness

        # 1. Temporal swipe check on palm center
        if len(primary.landmarks) >= 21:
            cx = (primary.landmarks[WRIST].x + primary.landmarks[MIDDLE_MCP].x) * 0.5
            cy = (primary.landmarks[WRIST].y + primary.landmarks[MIDDLE_MCP].y) * 0.5
            swipe = self.swipe_detector.update(cx, cy, now=ts)
            if swipe is not None:
                swipe_name, swipe_conf = swipe
                if swipe_conf >= self.confidence_threshold and ts >= self._cooldown_until:
                    self._state = GestureState.EXECUTED
                    self._executed_gesture = swipe_name
                    self._cooldown_until = ts + (self.cooldown_ms / 1000.0)
                    return GestureEvent(
                        name=swipe_name,
                        confidence=swipe_conf,
                        state=GestureState.EXECUTED,
                        hand=hand_label,
                        is_one_shot=True,
                        metadata={"trigger": "motion_swipe"},
                    )

        # 2. Static gesture classification
        raw_name, raw_conf = self.classifier.classify_static(primary)
        if raw_name == "none" or raw_conf < self.confidence_threshold:
            if ts < self._cooldown_until:
                return GestureEvent(
                    name=self._executed_gesture,
                    confidence=raw_conf,
                    state=GestureState.COOLDOWN,
                    hand=hand_label,
                )
            self._state = GestureState.UNKNOWN
            self._candidate_name = "none"
            self._one_shot_consumed = False
            return GestureEvent(
                name="none",
                confidence=raw_conf,
                state=GestureState.UNKNOWN,
                hand=hand_label,
            )

        # Cooldown gate after a one-shot execution
        if ts < self._cooldown_until:
            self._state = GestureState.COOLDOWN
            return GestureEvent(
                name=self._executed_gesture,
                confidence=raw_conf,
                state=GestureState.COOLDOWN,
                hand=hand_label,
                metadata={"cooldown_remaining_ms": round((self._cooldown_until - ts) * 1000.0)},
            )

        # Gesture change -> DETECTED
        if raw_name != self._candidate_name:
            self._candidate_name = raw_name
            self._candidate_hand = hand_label
            self._candidate_conf = raw_conf
            self._detected_since = ts
            self._one_shot_consumed = False
            self._state = GestureState.DETECTED
            return GestureEvent(
                name=raw_name,
                confidence=raw_conf,
                state=GestureState.DETECTED,
                hand=hand_label,
                hold_duration_ms=0.0,
            )

        # Holding same gesture
        hold_ms = (ts - self._detected_since) * 1000.0
        self._candidate_conf = 0.6 * raw_conf + 0.4 * self._candidate_conf

        if hold_ms < self.hold_duration_ms:
            self._state = GestureState.DETECTED
            return GestureEvent(
                name=raw_name,
                confidence=round(self._candidate_conf, 3),
                state=GestureState.DETECTED,
                hand=hand_label,
                hold_duration_ms=round(hold_ms, 1),
            )

        # Stable threshold reached
        is_one_shot = raw_name in ONE_SHOT_GESTURES
        if not self._one_shot_consumed:
            self._one_shot_consumed = True
            self._executed_gesture = raw_name
            self._state = GestureState.EXECUTED
            if is_one_shot:
                self._cooldown_until = ts + (self.cooldown_ms / 1000.0)
            return GestureEvent(
                name=raw_name,
                confidence=round(self._candidate_conf, 3),
                state=GestureState.EXECUTED,
                hand=hand_label,
                is_one_shot=True,
                hold_duration_ms=round(hold_ms, 1),
            )

        # Already fired once; keep reporting STABLE (never re-fire one-shot on every frame)
        self._state = GestureState.STABLE
        return GestureEvent(
            name=raw_name,
            confidence=round(self._candidate_conf, 3),
            state=GestureState.STABLE,
            hand=hand_label,
            is_one_shot=False,
            hold_duration_ms=round(hold_ms, 1),
        )
