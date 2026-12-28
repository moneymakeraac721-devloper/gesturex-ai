"""Module 05: 3D Gesture Controller 2.0 — JARVIS-inspired holographic model control signals."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.modules.base import BaseModule
from app.schemas import GestureEvent, GestureState, HandData, ModuleId
from app.vision.landmarks import MIDDLE_MCP, WRIST, palm_scale


class ThreeDControllerModule(BaseModule):
    module_id = ModuleId.THREE_D_CONTROLLER
    display_name = "3D Gesture Controller"
    description = (
        "Upload GLB/GLTF/OBJ/STL/FBX models and rotate, move, scale, freeze, "
        "wireframe-inspect, or reset them in real time using hand gestures."
    )
    requires_arm = False

    def __init__(self) -> None:
        self._prev_palm: Optional[tuple[float, float]] = None
        self._prev_pinch: Optional[float] = None
        self._prev_two_hand_dist: Optional[float] = None
        self._frozen = False
        self._mode = "idle"

    def reset_state(self) -> None:
        self._prev_palm = None
        self._prev_pinch = None
        self._prev_two_hand_dist = None
        self._frozen = False
        self._mode = "idle"

    def handle_frame(
        self,
        hands: List[HandData],
        gesture: GestureEvent,
        armed: bool,
        mappings: Dict[str, str],
    ) -> Optional[Dict[str, Any]]:
        if not hands or len(hands[0].landmarks) < 21:
            self._prev_palm = None
            self._prev_pinch = None
            self._prev_two_hand_dist = None
            self._mode = "idle"
            return None

        p0 = hands[0]
        cx = (p0.landmarks[WRIST].x + p0.landmarks[MIDDLE_MCP].x) * 0.5
        cy = (p0.landmarks[WRIST].y + p0.landmarks[MIDDLE_MCP].y) * 0.5

        dx, dy = 0.0, 0.0
        if self._prev_palm is not None:
            dx = max(-0.22, min(0.22, cx - self._prev_palm[0]))
            dy = max(-0.22, min(0.22, cy - self._prev_palm[1]))
        self._prev_palm = (cx, cy)

        # One-shot discrete actions on EXECUTED transitions
        toggle_wireframe = False
        reset_model = False
        if gesture.state == GestureState.EXECUTED:
            mapped_action = mappings.get(gesture.name, "")
            if mapped_action == "toggle_wireframe" or gesture.name == "two_fingers":
                toggle_wireframe = True
            elif mapped_action == "reset_model" or gesture.name == "thumbs_up":
                reset_model = True

        # Closed fist freezes interaction
        if gesture.name == "fist" and gesture.confidence >= 0.65:
            self._frozen = True
            self._mode = "freeze"
            self._prev_two_hand_dist = None
            return {
                "module": self.module_id.value,
                "mode": "freeze",
                "frozen": True,
                "rotate_dx": 0.0,
                "rotate_dy": 0.0,
                "translate_dx": 0.0,
                "translate_dy": 0.0,
                "zoom_delta": 0.0,
                "scale_delta": 0.0,
                "pinching": False,
                "toggle_wireframe": False,
                "reset_model": False,
                "hand_count": len(hands),
                "gesture": gesture.name,
                "handedness": p0.handedness,
            }
        self._frozen = False

        # Two-hand proportional scaling
        scale_delta = 0.0
        two_hand_active = False
        if len(hands) >= 2 and len(hands[1].landmarks) >= 21:
            two_hand_active = True
            p1 = hands[1]
            c1x = (p1.landmarks[WRIST].x + p1.landmarks[MIDDLE_MCP].x) * 0.5
            c1y = (p1.landmarks[WRIST].y + p1.landmarks[MIDDLE_MCP].y) * 0.5
            dist = ((c1x - cx) ** 2 + (c1y - cy) ** 2) ** 0.5
            if self._prev_two_hand_dist is not None:
                scale_delta = max(-0.25, min(0.25, dist - self._prev_two_hand_dist))
            self._prev_two_hand_dist = dist
        else:
            self._prev_two_hand_dist = None

        # Scale-normalized thumb-index pinch check
        scale_ref = max(palm_scale(p0.landmarks), 1e-4)
        pinch_norm = p0.pinch_thumb_index / scale_ref
        is_pinching = gesture.name == "pinch_index" or pinch_norm < 0.34

        zoom_delta = 0.0
        if self._prev_pinch is not None and is_pinching:
            zoom_delta = max(-0.35, min(0.35, pinch_norm - self._prev_pinch))
        self._prev_pinch = pinch_norm

        # Determine interaction mode
        translate_dx, translate_dy = 0.0, 0.0
        rotate_dx, rotate_dy = 0.0, 0.0

        if reset_model:
            self._mode = "reset"
        elif toggle_wireframe:
            self._mode = "wireframe"
        elif two_hand_active:
            self._mode = "scale"
        elif is_pinching:
            self._mode = "grab_move"
            translate_dx = dx
            translate_dy = dy
        elif gesture.name in ("open_palm", "one_finger", "four_fingers", "three_fingers"):
            self._mode = "rotate"
            rotate_dx = dx
            rotate_dy = dy
        else:
            self._mode = "idle"

        return {
            "module": self.module_id.value,
            "mode": self._mode,
            "frozen": False,
            "rotate_dx": round(rotate_dx, 4),
            "rotate_dy": round(rotate_dy, 4),
            "translate_dx": round(translate_dx, 4),
            "translate_dy": round(translate_dy, 4),
            "zoom_delta": round(zoom_delta, 4),
            "scale_delta": round(scale_delta, 4),
            "pinching": is_pinching,
            "pinch_ratio": round(pinch_norm, 3),
            "toggle_wireframe": toggle_wireframe,
            "reset_model": reset_model,
            "hand_count": len(hands),
            "gesture": gesture.name,
            "handedness": p0.handedness,
            "palm_center": {"x": round(cx, 4), "y": round(cy, 4)},
        }

    def get_status(self) -> Dict[str, Any]:
        return {
            **super().get_status(),
            "mode": self._mode,
            "frozen": self._frozen,
        }
