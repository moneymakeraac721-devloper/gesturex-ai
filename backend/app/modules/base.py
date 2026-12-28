"""Base interface for all GestureX AI modules."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional

from app.schemas import GestureEvent, HandData, ModuleId


class BaseModule(ABC):
    """Every module subscribes to normalized hand/gesture events via the CommandRouter."""

    module_id: ModuleId
    display_name: str
    description: str
    requires_arm: bool = False  # True for OS-level automation & physical actuators

    @abstractmethod
    def handle_frame(
        self,
        hands: List[HandData],
        gesture: GestureEvent,
        armed: bool,
        mappings: Dict[str, str],
    ) -> Optional[Dict[str, Any]]:
        """Process a frame event when this module is the single active module."""

    def reset_state(self) -> None:
        """Reset transient state when module activates, deactivates, or emergency stops."""

    def get_status(self) -> Dict[str, Any]:
        return {
            "id": self.module_id.value,
            "name": self.display_name,
            "description": self.description,
            "requires_arm": self.requires_arm,
            "available": True,
            "status_detail": "Ready",
        }
