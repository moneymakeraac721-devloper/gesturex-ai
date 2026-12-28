"""Platform-specific desktop automation adapters with honest capability reporting."""

from __future__ import annotations

import platform
import subprocess
import threading
import webbrowser
from typing import Any, Dict, List, Optional, Tuple

from app.utils.logging_utils import get_logger

logger = get_logger(__name__)

IS_WINDOWS = platform.system() == "Windows"


class MouseAdapter:
    """Safe PyAutoGUI mouse controller adapter."""

    def __init__(self) -> None:
        self._pyautogui = None
        self._available = False
        self._error: Optional[str] = None
        self._init()

    def _init(self) -> None:
        try:
            import pyautogui

            pyautogui.FAILSAFE = True  # Move cursor to top-left corner to abort
            pyautogui.PAUSE = 0.0
            self._pyautogui = pyautogui
            self._available = True
        except Exception as exc:
            self._available = False
            self._error = f"PyAutoGUI unavailable: {exc}"

    @property
    def available(self) -> bool:
        return self._available

    @property
    def error(self) -> Optional[str]:
        return self._error

    def screen_size(self) -> Tuple[int, int]:
        if not self._available or self._pyautogui is None:
            return (1920, 1080)
        size = self._pyautogui.size()
        return int(size.width), int(size.height)

    def move_to(self, x: int, y: int) -> Tuple[bool, str]:
        if not self._available or self._pyautogui is None:
            return False, self._error or "Mouse adapter unavailable."
        try:
            w, h = self.screen_size()
            cx = max(2, min(w - 3, int(x)))
            cy = max(2, min(h - 3, int(y)))
            self._pyautogui.moveTo(cx, cy)
            return True, f"Moved cursor to ({cx}, {cy})"
        except Exception as exc:
            return False, f"Cursor move failed: {exc}"

    def click(self, button: str = "left", clicks: int = 1) -> Tuple[bool, str]:
        if not self._available or self._pyautogui is None:
            return False, self._error or "Mouse adapter unavailable."
        try:
            self._pyautogui.click(button=button, clicks=clicks)
            return True, f"{button.capitalize()} click ({clicks}x)"
        except Exception as exc:
            return False, f"Click failed: {exc}"

    def mouse_down(self, button: str = "left") -> Tuple[bool, str]:
        if not self._available or self._pyautogui is None:
            return False, self._error or "Mouse adapter unavailable."
        try:
            self._pyautogui.mouseDown(button=button)
            return True, "Drag started"
        except Exception as exc:
            return False, f"Mouse down failed: {exc}"

    def mouse_up(self, button: str = "left") -> Tuple[bool, str]:
        if not self._available or self._pyautogui is None:
            return False, self._error or "Mouse adapter unavailable."
        try:
            self._pyautogui.mouseUp(button=button)
            return True, "Drag ended"
        except Exception as exc:
            return False, f"Mouse up failed: {exc}"

    def scroll(self, clicks: int) -> Tuple[bool, str]:
        if not self._available or self._pyautogui is None:
            return False, self._error or "Mouse adapter unavailable."
        try:
            self._pyautogui.scroll(int(clicks))
            return True, f"Scrolled {clicks}"
        except Exception as exc:
            return False, f"Scroll failed: {exc}"


class KeyboardAdapter:
    """Safe PyAutoGUI keyboard shortcut adapter (allowlisted keys only)."""

    ALLOWED_KEYS = {
        "left", "right", "up", "down", "space", "enter", "esc", "escape",
        "backspace", "tab", "f5", "b", "w", "n", "t",
        "playpause", "nexttrack", "prevtrack", "volumemute", "volumeup", "volumedown",
        "browserback", "browserforward", "browserrefresh",
    }

    def __init__(self) -> None:
        self._pyautogui = None
        self._available = False
        self._error: Optional[str] = None
        try:
            import pyautogui

            self._pyautogui = pyautogui
            self._available = True
        except Exception as exc:
            self._error = f"PyAutoGUI keyboard unavailable: {exc}"

    @property
    def available(self) -> bool:
        return self._available

    @property
    def error(self) -> Optional[str]:
        return self._error

    def press(self, key: str) -> Tuple[bool, str]:
        k = key.strip().lower()
        if k not in self.ALLOWED_KEYS:
            return False, f"Key '{key}' is not in the GestureX allowlist."
        if not self._available or self._pyautogui is None:
            return False, self._error or "Keyboard adapter unavailable."
        try:
            self._pyautogui.press(k)
            return True, f"Pressed {k}"
        except Exception as exc:
            return False, f"Key press failed: {exc}"

    def hotkey(self, *keys: str) -> Tuple[bool, str]:
        allowed_mods = {"ctrl", "alt", "shift", "win", "command"}
        cleaned = [k.strip().lower() for k in keys]
        for k in cleaned:
            if k not in allowed_mods and k not in self.ALLOWED_KEYS:
                return False, f"Hotkey token '{k}' is not allowlisted."
        if not self._available or self._pyautogui is None:
            return False, self._error or "Keyboard adapter unavailable."
        try:
            self._pyautogui.hotkey(*cleaned)
            return True, f"Hotkey {'+'.join(cleaned)}"
        except Exception as exc:
            return False, f"Hotkey failed: {exc}"

    def type_single_char(self, ch: str) -> Tuple[bool, str]:
        if len(ch) != 1 or not (32 <= ord(ch) <= 126):
            return False, "Only printable ASCII characters are allowed for external typing."
        if not self._available or self._pyautogui is None:
            return False, self._error or "Keyboard adapter unavailable."
        try:
            self._pyautogui.write(ch)
            return True, f"Typed character"
        except Exception as exc:
            return False, f"Typing failed: {exc}"


class VolumeAdapter:
    """Windows Core Audio (pycaw) volume adapter with honest cross-platform reporting."""

    def __init__(self) -> None:
        self._available = False
        self._error: Optional[str] = None
        self._tls = threading.local()
        if not IS_WINDOWS:
            self._error = f"System volume control via Pycaw is Windows-only (detected OS: {platform.system()})."
        else:
            self._probe()

    def _get_endpoint(self):
        import comtypes
        from pycaw.pycaw import AudioUtilities

        if not getattr(self._tls, "com_initialized", False):
            comtypes.CoInitialize()
            self._tls.com_initialized = True
        speakers = AudioUtilities.GetSpeakers()
        # pycaw 2025+ exposes .EndpointVolume directly; older versions use .Activate
        if hasattr(speakers, "EndpointVolume"):
            return speakers.EndpointVolume
        from ctypes import POINTER, cast
        from comtypes import CLSCTX_ALL
        from pycaw.pycaw import IAudioEndpointVolume

        interface = speakers.Activate(IAudioEndpointVolume._iid_, CLSCTX_ALL, None)
        return cast(interface, POINTER(IAudioEndpointVolume))

    def _probe(self) -> None:
        try:
            vol = self._get_endpoint()
            _ = vol.GetMasterVolumeLevelScalar()
            self._available = True
            self._error = None
        except Exception as exc:
            self._available = False
            self._error = f"Windows audio endpoint unavailable: {exc}"

    @property
    def available(self) -> bool:
        return self._available

    @property
    def error(self) -> Optional[str]:
        return self._error

    def get_state(self) -> Dict[str, Any]:
        if not IS_WINDOWS:
            return {"available": False, "volume": None, "muted": None, "error": self._error}
        try:
            vol = self._get_endpoint()
            pct = round(float(vol.GetMasterVolumeLevelScalar()) * 100.0, 1)
            muted = bool(vol.GetMute())
            self._available = True
            self._error = None
            return {"available": True, "volume": pct, "muted": muted, "error": None}
        except Exception as exc:
            self._available = False
            self._error = f"Failed to read volume: {exc}"
            return {"available": False, "volume": None, "muted": None, "error": self._error}

    def set_volume(self, percent: float) -> Tuple[bool, str, Optional[float]]:
        if not IS_WINDOWS:
            return False, self._error or "Unsupported OS", None
        clamped = max(0.0, min(100.0, float(percent)))
        try:
            vol = self._get_endpoint()
            vol.SetMasterVolumeLevelScalar(clamped / 100.0, None)
            actual = round(float(vol.GetMasterVolumeLevelScalar()) * 100.0, 1)
            return True, f"Volume set to {actual:.0f}%", actual
        except Exception as exc:
            return False, f"Failed to set volume: {exc}", None

    def set_mute(self, muted: bool) -> Tuple[bool, str, Optional[bool]]:
        if not IS_WINDOWS:
            return False, self._error or "Unsupported OS", None
        try:
            vol = self._get_endpoint()
            vol.SetMute(1 if muted else 0, None)
            actual = bool(vol.GetMute())
            return True, "Muted" if actual else "Unmuted", actual
        except Exception as exc:
            return False, f"Failed to change mute state: {exc}", None


class BrightnessAdapter:
    """Platform adapter for display brightness where supported."""

    def __init__(self) -> None:
        self._available = False
        self._error: Optional[str] = None
        try:
            import screen_brightness_control as sbc

            self._sbc = sbc
            levels = sbc.get_brightness()
            self._available = isinstance(levels, list) and len(levels) > 0
            if not self._available:
                self._error = "No controllable display brightness monitor detected."
        except Exception as exc:
            self._sbc = None
            self._available = False
            self._error = f"Brightness control unavailable: {exc}"

    @property
    def available(self) -> bool:
        return self._available

    @property
    def error(self) -> Optional[str]:
        return self._error

    def get_brightness(self) -> Optional[int]:
        if not self._available or self._sbc is None:
            return None
        try:
            levels = self._sbc.get_brightness()
            return int(levels[0]) if levels else None
        except Exception:
            return None

    def adjust(self, delta: int) -> Tuple[bool, str]:
        if not self._available or self._sbc is None:
            return False, self._error or "Brightness control unsupported."
        try:
            cur = self.get_brightness()
            if cur is None:
                return False, "Could not read current screen brightness."
            target = max(10, min(100, cur + int(delta)))
            self._sbc.set_brightness(target)
            return True, f"Brightness set to {target}%"
        except Exception as exc:
            return False, f"Brightness adjustment failed: {exc}"


# Strict desktop application allowlist — NEVER accept arbitrary shell commands
ALLOWLISTED_APPS: Dict[str, Dict[str, Any]] = {
    "open_calculator": {
        "label": "Calculator",
        "win": ["calc.exe"],
        "darwin": ["open", "-a", "Calculator"],
        "linux": ["gnome-calculator"],
        "sensitive": False,
    },
    "open_notepad": {
        "label": "Notepad / Text Editor",
        "win": ["notepad.exe"],
        "darwin": ["open", "-a", "TextEdit"],
        "linux": ["gedit"],
        "sensitive": False,
    },
    "open_explorer": {
        "label": "File Explorer",
        "win": ["explorer.exe"],
        "darwin": ["open", "."],
        "linux": ["xdg-open", "."],
        "sensitive": True,
    },
    "open_browser": {
        "label": "Default Web Browser",
        "url": "https://example.com",
        "sensitive": False,
    },
}


def launch_allowlisted_app(action_id: str) -> Tuple[bool, str]:
    spec = ALLOWLISTED_APPS.get(action_id)
    if spec is None:
        return False, f"Action '{action_id}' is not in the approved application allowlist."
    try:
        if "url" in spec:
            webbrowser.open(spec["url"])
            return True, f"Opened {spec['label']}."
        sys_name = platform.system().lower()
        key = "win" if "win" in sys_name else ("darwin" if "darwin" in sys_name else "linux")
        cmd: List[str] = spec[key]
        subprocess.Popen(cmd, shell=False)
        return True, f"Launched {spec['label']}."
    except Exception as exc:
        return False, f"Failed to launch {spec['label']}: {exc}"
