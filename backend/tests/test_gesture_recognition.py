"""Automated tests for gesture state machine, hold duration, smoothing, and swipe deduplication."""

from __future__ import annotations

from app.schemas import FingerStates, GestureState, HandData
from app.vision.gesture_recognition import GestureRecognitionEngine
from app.vision.gesture_smoothing import ExponentialSmoother, SwipeDetector
from tests.test_vision_geometry import build_synthetic_hand


def make_hand(name: str) -> HandData:
    if name == "open_palm":
        lms = build_synthetic_hand(True, True, True, True, True)
        fs = FingerStates(thumb=True, index=True, middle=True, ring=True, pinky=True, confidences={"thumb": 0.9, "index": 0.9, "middle": 0.9, "ring": 0.9, "pinky": 0.9})
    elif name == "fist":
        lms = build_synthetic_hand(False, False, False, False, False)
        fs = FingerStates(confidences={"thumb": 0.9, "index": 0.9, "middle": 0.9, "ring": 0.9, "pinky": 0.9})
    else:
        lms = build_synthetic_hand(index_open=True, middle_open=True)
        fs = FingerStates(index=True, middle=True, confidences={"thumb": 0.9, "index": 0.9, "middle": 0.9, "ring": 0.9, "pinky": 0.9})
    return HandData(handedness="right", score=0.95, landmarks=lms, finger_states=fs, pinch_thumb_index=0.3, pinch_thumb_middle=0.3)


def test_state_machine_prevents_repeated_execution():
    eng = GestureRecognitionEngine(confidence_threshold=0.6, hold_duration_ms=200, cooldown_ms=500)
    hand = make_hand("open_palm")

    # Initial frame -> DETECTED
    ev1 = eng.process([hand], now=1.0)
    assert ev1.name == "open_palm"
    assert ev1.state == GestureState.DETECTED

    # Still within hold duration -> DETECTED
    ev2 = eng.process([hand], now=1.15)
    assert ev2.state == GestureState.DETECTED

    # Past hold duration -> EXECUTED exactly once
    ev3 = eng.process([hand], now=1.25)
    assert ev3.state == GestureState.EXECUTED
    assert ev3.is_one_shot is True

    # Holding same pose -> STABLE (must NOT re-fire EXECUTED)
    ev4 = eng.process([hand], now=1.40)
    assert ev4.state == GestureState.STABLE
    assert ev4.is_one_shot is False


def test_exponential_smoother():
    s = ExponentialSmoother(alpha=0.5)
    assert s.update(10.0) == 10.0
    assert s.update(20.0) == 15.0
    s.reset()
    assert s.update(4.0) == 4.0


def test_swipe_detector_and_cooldown():
    sd = SwipeDetector(window_seconds=0.4, min_distance=0.2, cooldown_seconds=0.8)
    assert sd.update(0.2, 0.5, now=1.0) is None
    assert sd.update(0.3, 0.5, now=1.05) is None
    assert sd.update(0.4, 0.5, now=1.10) is None
    res = sd.update(0.55, 0.5, now=1.15)
    assert res is not None and res[0] == "swipe_right"

    # Immediate follow-up swipe blocked by cooldown
    assert sd.update(0.55, 0.5, now=1.20) is None
    assert sd.update(0.4, 0.5, now=1.25) is None
    assert sd.update(0.25, 0.5, now=1.30) is None
    assert sd.update(0.1, 0.5, now=1.35) is None
