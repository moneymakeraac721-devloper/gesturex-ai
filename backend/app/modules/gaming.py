"""Module 08: Gesture Gaming Arena — strictly browser-side, never triggers OS commands."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.modules.base import BaseModule
from app.schemas import GestureEvent, HandData, ModuleId
from app.vision.landmarks import INDEX_TIP, palm_scale


class GamingModule(BaseModule):
    module_id = ModuleId.GAMING
    display_name = "Gesture Gaming Arena"
    description = "Play Rock-Paper-Scissors, Reaction Challenge, and Target Aiming inside the browser."
    requires_arm = False

    def handle_frame(
        self,
        hands: List[HandData],
        gesture: GestureEvent,
        armed: bool,
        mappings: Dict[str, str],
    ) -> Optional[Dict[str, Any]]:
        if not hands or len(hands[0].landmarks) < 21:
            return None
        primary = hands[0]
        rps = None
        if gesture.name == "fist":
            rps = "rock"
        elif gesture.name == "open_palm":
            rps = "paper"
        elif gesture.name == "two_fingers":
            rps = "scissors"
        return {
            "module": self.module_id.value,
            "gesture": gesture.name,
            "state": gesture.state.value,
            "confidence": round(gesture.confidence, 3),
            "rps_move": rps,
            "aim_point": {
                "x": round(primary.landmarks[INDEX_TIP].x, 4),
                "y": round(primary.landmarks[INDEX_TIP].y, 4),
            },
            "pinched": (primary.pinch_thumb_index / max(palm_scale(primary.landmarks), 1e-4)) < 0.33,
        }
