"""Central Command Router enforcing single active module, safety gates, and emergency stop."""

from __future__ import annotations

import threading
import uuid
from typing import Any, Dict, List, Optional, Tuple

from app.modules.air_drawing import AirDrawingModule
from app.modules.base import BaseModule
from app.modules.desktop_assistant import DesktopAssistantModule
from app.modules.gaming import GamingModule
from app.modules.presentation import PresentationModule
from app.modules.sign_language import SignLanguageModule
from app.modules.smart_home import SmartHomeModule
from app.modules.three_d_controller import ThreeDControllerModule
from app.modules.virtual_keyboard import VirtualKeyboardModule
from app.modules.virtual_mouse import VirtualMouseModule
from app.modules.volume_controller import VolumeControllerModule
from app.schemas import GestureEvent, GestureState, HandData, ModuleId
from app.services.analytics_service import analytics_service
from app.services.settings_service import settings_service
from app.utils.logging_utils import get_logger
from app.vision.gesture_recognition import GestureRecognitionEngine

logger = get_logger(__name__)


class CommandRouter:
    """Routes normalized gesture events to EXACTLY ONE active module.

    Rules:
    1. Only one module can be active at a time.
    2. Switching modules resets gesture recognition & previous module state.
    3. System starts DISARMED — OS automation never runs automatically.
    4. Emergency stop immediately disarms, deactivates module, and resets states.
    """

    def __init__(self, gesture_engine: GestureRecognitionEngine) -> None:
        self._lock = threading.RLock()
        self._gesture_engine = gesture_engine
        self._active_module_id: Optional[ModuleId] = None
        self._armed: bool = False  # ALWAYS default DISARMED
        self._emergency_stopped: bool = False
        self._last_executed_event_key: Optional[str] = None

        self.virtual_mouse = VirtualMouseModule()
        self.volume_controller = VolumeControllerModule()
        self.presentation = PresentationModule()
        self.air_drawing = AirDrawingModule()
        self.three_d_controller = ThreeDControllerModule()
        self.smart_home = SmartHomeModule()
        self.sign_language = SignLanguageModule()
        self.gaming = GamingModule()
        self.virtual_keyboard = VirtualKeyboardModule()
        self.desktop_assistant = DesktopAssistantModule()

        self.modules: Dict[ModuleId, BaseModule] = {
            ModuleId.VIRTUAL_MOUSE: self.virtual_mouse,
            ModuleId.VOLUME_CONTROLLER: self.volume_controller,
            ModuleId.PRESENTATION: self.presentation,
            ModuleId.AIR_DRAWING: self.air_drawing,
            ModuleId.THREE_D_CONTROLLER: self.three_d_controller,
            ModuleId.SMART_HOME: self.smart_home,
            ModuleId.SIGN_LANGUAGE: self.sign_language,
            ModuleId.GAMING: self.gaming,
            ModuleId.VIRTUAL_KEYBOARD: self.virtual_keyboard,
            ModuleId.DESKTOP_ASSISTANT: self.desktop_assistant,
        }

    @property
    def active_module_id(self) -> Optional[ModuleId]:
        with self._lock:
            return self._active_module_id

    @property
    def armed(self) -> bool:
        with self._lock:
            return self._armed

    @property
    def emergency_stopped(self) -> bool:
        with self._lock:
            return self._emergency_stopped

    def activate(self, module_id: ModuleId) -> Tuple[bool, str]:
        with self._lock:
            disabled = set(settings_service.get().disabled_modules)
            if module_id in disabled:
                return False, f"Module '{module_id.value}' is disabled in Settings."
            if self._active_module_id is not None and self._active_module_id != module_id:
                self.modules[self._active_module_id].reset_state()
            self._active_module_id = module_id
            self._emergency_stopped = False
            self._last_executed_event_key = None
            self._gesture_engine.reset()
            self.modules[module_id].reset_state()
            logger.info("Activated module: %s (armed=%s)", module_id.value, self._armed)
            return True, f"Activated {self.modules[module_id].display_name}."

    def deactivate(self) -> str:
        with self._lock:
            if self._active_module_id is None:
                return "No active module."
            prev = self._active_module_id
            self.modules[prev].reset_state()
            self._active_module_id = None
            self._last_executed_event_key = None
            self._gesture_engine.reset()
            logger.info("Deactivated module: %s", prev.value)
            return f"Deactivated {prev.value}."

    def set_armed(self, armed: bool, confirm: bool = False) -> Tuple[bool, str]:
        with self._lock:
            if armed and not confirm:
                return False, "Explicit confirmation required to arm desktop/hardware automation."
            self._armed = bool(armed)
            if armed:
                self._emergency_stopped = False
            else:
                if self._active_module_id is not None:
                    self.modules[self._active_module_id].reset_state()
                self.virtual_keyboard.reset_state()
            logger.warning("Automation state changed: armed=%s", self._armed)
            return True, "Automation ARMED." if self._armed else "Automation DISARMED."

    def emergency_stop(self) -> Dict[str, Any]:
        with self._lock:
            prev_module = self._active_module_id.value if self._active_module_id else None
            self._armed = False
            self._emergency_stopped = True
            if self._active_module_id is not None:
                self.modules[self._active_module_id].reset_state()
            for mod in self.modules.values():
                mod.reset_state()
            self._active_module_id = None
            self._last_executed_event_key = None
            self._gesture_engine.reset()
            logger.warning("GLOBAL EMERGENCY STOP triggered (previous_module=%s)", prev_module)
            return {
                "emergency_stopped": True,
                "armed": False,
                "previous_module": prev_module,
                "active_module": None,
                "command_id": f"estop-{uuid.uuid4().hex[:8]}",
            }

    def list_modules(self) -> List[Dict[str, Any]]:
        with self._lock:
            active = self._active_module_id
            disabled = set(settings_service.get().disabled_modules)
            items = []
            for mod_id, mod in self.modules.items():
                info = mod.get_status()
                info["active"] = mod_id == active
                info["enabled"] = mod_id not in disabled
                items.append(info)
            return items

    def route_frame(self, hands: List[HandData], gesture: GestureEvent) -> Optional[Dict[str, Any]]:
        with self._lock:
            if self._emergency_stopped or self._active_module_id is None:
                return None
            active_id = self._active_module_id
            module = self.modules[active_id]
            armed = self._armed

        # Track executed gestures in analytics (never double-count steady frames)
        if gesture.state == GestureState.EXECUTED and gesture.name != "none":
            analytics_service.record_gesture(gesture.name, active_id.value, gesture.confidence, gesture.hand)

        mappings = settings_service.get().gesture_mappings.get(active_id.value, {})
        result = module.handle_frame(hands, gesture, armed=armed, mappings=mappings)
        if result and gesture.state == GestureState.EXECUTED and active_id in (
            ModuleId.PRESENTATION,
            ModuleId.DESKTOP_ASSISTANT,
        ):
            analytics_service.record_command(
                active_id.value,
                str(result.get("action") or result.get("action_id") or gesture.name),
                bool(result.get("ok", False)),
                str(result.get("message", "")),
            )
        return result
