"""Automated tests for CommandRouter single-module isolation, disarming, and emergency stop."""

from __future__ import annotations

from app.schemas import ModuleId
from app.services.command_router import CommandRouter
from app.vision.gesture_recognition import GestureRecognitionEngine
from tests.test_gesture_recognition import make_hand


def test_router_starts_disarmed_and_no_active_module():
    router = CommandRouter(GestureRecognitionEngine())
    assert router.armed is False
    assert router.active_module_id is None


def test_router_single_active_module_isolation():
    router = CommandRouter(GestureRecognitionEngine())
    ok, _ = router.activate(ModuleId.AIR_DRAWING)
    assert ok is True
    assert router.active_module_id == ModuleId.AIR_DRAWING

    ok2, _ = router.activate(ModuleId.GAMING)
    assert ok2 is True
    assert router.active_module_id == ModuleId.GAMING

    mods = {m["id"]: m["active"] for m in router.list_modules()}
    assert sum(1 for v in mods.values() if v) == 1
    assert mods["gaming"] is True
    assert mods["air_drawing"] is False


def test_arm_requires_confirmation_and_emergency_stop_disarms():
    router = CommandRouter(GestureRecognitionEngine())
    ok, msg = router.set_armed(True, confirm=False)
    assert ok is False
    assert router.armed is False

    ok, _ = router.set_armed(True, confirm=True)
    assert ok is True
    assert router.armed is True

    router.activate(ModuleId.PRESENTATION)
    estop = router.emergency_stop()
    assert estop["emergency_stopped"] is True
    assert router.armed is False
    assert router.active_module_id is None


def test_emergency_stopped_router_blocks_routing():
    eng = GestureRecognitionEngine(hold_duration_ms=50)
    router = CommandRouter(eng)
    router.activate(ModuleId.GAMING)
    router.emergency_stop()
    hand = make_hand("open_palm")
    ev = eng.process([hand], now=1.0)
    assert router.route_frame([hand], ev) is None
