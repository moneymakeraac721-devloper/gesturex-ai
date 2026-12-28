"""Automated tests for normalized landmark geometry & left/right finger detection."""

from __future__ import annotations

from app.schemas import LandmarkPoint
from app.vision.finger_detector import finger_detector
from app.vision.landmarks import compute_bbox, normalize_landmarks_for_ml, palm_scale


def build_synthetic_hand(
    thumb_open: bool = False,
    index_open: bool = False,
    middle_open: bool = False,
    ring_open: bool = False,
    pinky_open: bool = False,
    handedness: str = "right",
) -> list[LandmarkPoint]:
    """Builds a realistic 21-point synthetic normalized hand."""
    sign = -1.0 if handedness == "right" else 1.0
    pts = [LandmarkPoint(x=0.5, y=0.8, z=0.0)]  # 0 wrist

    # Thumb (1..4)
    pts.append(LandmarkPoint(x=0.5 + sign * 0.05, y=0.73, z=0.0))
    pts.append(LandmarkPoint(x=0.5 + sign * 0.09, y=0.66, z=0.0))
    if thumb_open:
        pts.append(LandmarkPoint(x=0.5 + sign * 0.14, y=0.60, z=0.0))
        pts.append(LandmarkPoint(x=0.5 + sign * 0.20, y=0.54, z=0.0))
    else:
        pts.append(LandmarkPoint(x=0.5 + sign * 0.04, y=0.66, z=0.0))
        pts.append(LandmarkPoint(x=0.5 - sign * 0.01, y=0.67, z=0.0))

    def add_finger(x_base: float, is_open: bool):
        pts.append(LandmarkPoint(x=x_base, y=0.58, z=0.0))  # MCP
        if is_open:
            pts.append(LandmarkPoint(x=x_base, y=0.45, z=0.0))  # PIP
            pts.append(LandmarkPoint(x=x_base, y=0.35, z=0.0))  # DIP
            pts.append(LandmarkPoint(x=x_base, y=0.25, z=0.0))  # TIP
        else:
            pts.append(LandmarkPoint(x=x_base, y=0.55, z=0.0))  # PIP
            pts.append(LandmarkPoint(x=x_base, y=0.64, z=0.0))  # DIP
            pts.append(LandmarkPoint(x=x_base, y=0.70, z=0.0))  # TIP

    add_finger(0.5 + sign * 0.07, index_open)
    add_finger(0.5 + sign * 0.01, middle_open)
    add_finger(0.5 - sign * 0.05, ring_open)
    add_finger(0.5 - sign * 0.10, pinky_open)
    return pts


def test_open_palm_both_hands():
    for hand in ("right", "left"):
        lms = build_synthetic_hand(True, True, True, True, True, handedness=hand)
        fs = finger_detector.detect(lms, handedness=hand)
        assert fs.thumb and fs.index and fs.middle and fs.ring and fs.pinky


def test_closed_fist_both_hands():
    for hand in ("right", "left"):
        lms = build_synthetic_hand(False, False, False, False, False, handedness=hand)
        fs = finger_detector.detect(lms, handedness=hand)
        assert not (fs.thumb or fs.index or fs.middle or fs.ring or fs.pinky)


def test_one_and_two_fingers():
    one = build_synthetic_hand(index_open=True)
    fs1 = finger_detector.detect(one, handedness="right")
    assert fs1.index is True and fs1.middle is False and fs1.ring is False

    two = build_synthetic_hand(index_open=True, middle_open=True)
    fs2 = finger_detector.detect(two, handedness="right")
    assert fs2.index is True and fs2.middle is True and fs2.ring is False


def test_scale_and_normalization_helpers():
    lms = build_synthetic_hand(True, True, True, True, True)
    scale = palm_scale(lms)
    assert scale > 0.05
    bbox = compute_bbox(lms)
    assert 0.0 <= bbox[0] < bbox[2] <= 1.0
    assert 0.0 <= bbox[1] < bbox[3] <= 1.0
    vec = normalize_landmarks_for_ml(lms)
    assert len(vec) == 63
    assert abs(vec[0]) < 1e-6 and abs(vec[1]) < 1e-6  # wrist centered at origin
