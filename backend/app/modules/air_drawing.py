"""Module 04: Air Drawing Studio — browser-side canvas coordinates from hand tracking."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.modules.base import BaseModule
from app.schemas import GestureEvent, GestureState, HandData, ModuleId
from app.vision.gesture_smoothing import PointSmoother2D
from app.vision.landmarks import INDEX_TIP


class AirDrawingModule(BaseModule):
    module_id = ModuleId.AIR_DRAWING
    display_name = "Air Drawing Studio"
    description = "Draw in the air on a live browser canvas with brush, eraser, undo/redo, and PNG export."
    requires_arm = False

    def __init__(self) -> None:
        self._smoother = PointSmoother2D(alpha=0.5)
        self._current_tool = "brush"

    def reset_state(self) -> None:
        self._smoother.reset()

    def handle_frame(
        self,
        hands: List[HandData],
        gesture: GestureEvent,
        armed: bool,
        mappings: Dict[str, str],
    ) -> Optional[Dict[str, Any]]:
        if not hands or len(hands[0].landmarks) < 21:
            self._smoother.reset()
            return {"module": self.module_id.value, "drawing": False, "tool": self._current_tool}

        primary = hands[0]
        tip = primary.landmarks[INDEX_TIP]
        sx, sy = self._smoother.update(tip.x, tip.y)

        drawing = False
        tool_event: Optional[str] = None
        if gesture.name == "one_finger":
            drawing = True
            self._current_tool = "brush"
        elif gesture.name == "two_fingers":
            drawing = True
            self._current_tool = "eraser"
        elif gesture.name == "three_fingers" and gesture.state == GestureState.EXECUTED:
            self._current_tool = "eraser" if self._current_tool == "brush" else "brush"
            tool_event = "cycle_tool"
        elif gesture.name in ("open_palm", "fist"):
            drawing = False

        return {
            "module": self.module_id.value,
            "drawing": drawing,
            "tool": self._current_tool,
            "tool_event": tool_event,
            "point": {"x": round(sx, 4), "y": round(sy, 4)},
            "gesture": gesture.name,
        }
