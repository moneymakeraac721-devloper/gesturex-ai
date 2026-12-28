"""Automated tests for 3D Gesture Controller 2.0 interaction modes and discrete triggers."""

from __future__ import annotations

from app.modules.three_d_controller import ThreeDControllerModule
from app.schemas import FingerStates, GestureEvent, GestureState, HandData
from tests.test_vision_geometry import build_synthetic_hand


def _hand(x_shift: float = 0.0, pinch: float = 0.35, handedness: str = "right") -> HandData:
    lms = build_synthetic_hand(True, True, True, True, True, handedness=handedness)
    for lm in lms:
        lm.x = max(0.0, min(1.0, lm.x + x_shift))
    return HandData(
        handedness=handedness,  # type: ignore[arg-type]
        score=0.95,
        landmarks=lms,
        finger_states=FingerStates(thumb=True, index=True, middle=True, ring=True, pinky=True),
        pinch_thumb_index=pinch,
        pinch_thumb_middle=0.35,
    )


def test_open_palm_rotates_and_pinch_translates():
    mod = ThreeDControllerModule()
    ev_palm = GestureEvent(name="open_palm", confidence=0.9, state=GestureState.STABLE, hand="right")
    r1 = mod.handle_frame([_hand(0.0)], ev_palm, armed=False, mappings={})
    r2 = mod.handle_frame([_hand(0.08)], ev_palm, armed=False, mappings={})
    assert r1 is not None and r2 is not None
    assert r2["mode"] == "rotate"
    assert r2["rotate_dx"] > 0.0

    ev_pinch = GestureEvent(name="pinch_index", confidence=0.9, state=GestureState.STABLE, hand="right")
    r3 = mod.handle_frame([_hand(0.14, pinch=0.02)], ev_pinch, armed=False, mappings={})
    assert r3 is not None
    assert r3["mode"] == "grab_move"
    assert r3["pinching"] is True
    assert r3["translate_dx"] > 0.0


def test_two_hand_scale_and_fist_freeze():
    mod = ThreeDControllerModule()
    ev = GestureEvent(name="open_palm", confidence=0.9, state=GestureState.STABLE, hand="both")
    mod.handle_frame([_hand(-0.15, handedness="left"), _hand(0.15, handedness="right")], ev, False, {})
    scaled = mod.handle_frame([_hand(-0.25, handedness="left"), _hand(0.25, handedness="right")], ev, False, {})
    assert scaled is not None
    assert scaled["mode"] == "scale"
    assert scaled["scale_delta"] > 0.0

    ev_fist = GestureEvent(name="fist", confidence=0.9, state=GestureState.STABLE, hand="right")
    frozen = mod.handle_frame([_hand(0.0)], ev_fist, False, {})
    assert frozen is not None
    assert frozen["frozen"] is True
    assert frozen["mode"] == "freeze"
    assert frozen["rotate_dx"] == 0.0 and frozen["translate_dx"] == 0.0


def test_two_fingers_wireframe_and_thumbs_up_reset():
    mod = ThreeDControllerModule()
    ev_two = GestureEvent(name="two_fingers", confidence=0.9, state=GestureState.EXECUTED, hand="right", is_one_shot=True)
    r_wf = mod.handle_frame([_hand(0.0)], ev_two, False, {"two_fingers": "toggle_wireframe"})
    assert r_wf is not None and r_wf["toggle_wireframe"] is True

    ev_thumb = GestureEvent(name="thumbs_up", confidence=0.9, state=GestureState.EXECUTED, hand="right", is_one_shot=True)
    r_rst = mod.handle_frame([_hand(0.0)], ev_thumb, False, {"thumbs_up": "reset_model"})
    assert r_rst is not None and r_rst["reset_model"] is True

    # Hand loss resets internal deltas cleanly
    assert mod.handle_frame([], ev_thumb, False, {}) is None
