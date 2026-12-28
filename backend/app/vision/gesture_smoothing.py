"""Exponential smoothing and temporal swipe detection."""

from __future__ import annotations

import time
from collections import deque
from typing import Deque, Optional, Tuple


class ExponentialSmoother:
    """EMA smoother for 1D scalar values."""

    def __init__(self, alpha: float = 0.45) -> None:
        self.alpha = max(0.05, min(0.99, float(alpha)))
        self._value: Optional[float] = None

    def update(self, value: float) -> float:
        if self._value is None:
            self._value = value
        else:
            self._value = self.alpha * value + (1.0 - self.alpha) * self._value
        return self._value

    def reset(self) -> None:
        self._value = None


class PointSmoother2D:
    """EMA smoother for 2D normalized coordinates."""

    def __init__(self, alpha: float = 0.45) -> None:
        self._x = ExponentialSmoother(alpha)
        self._y = ExponentialSmoother(alpha)

    def set_alpha(self, alpha: float) -> None:
        clamped = max(0.05, min(0.99, float(alpha)))
        self._x.alpha = clamped
        self._y.alpha = clamped

    def update(self, x: float, y: float) -> Tuple[float, float]:
        return self._x.update(x), self._y.update(y)

    def reset(self) -> None:
        self._x.reset()
        self._y.reset()


class SwipeDetector:
    """Detects directional hand swipes over a rolling temporal window with cooldown."""

    def __init__(
        self,
        window_seconds: float = 0.35,
        min_distance: float = 0.20,
        cooldown_seconds: float = 0.75,
    ) -> None:
        self.window_seconds = window_seconds
        self.min_distance = min_distance
        self.cooldown_seconds = cooldown_seconds
        self._history: Deque[Tuple[float, float, float]] = deque(maxlen=32)
        self._last_swipe_ts: float = 0.0

    def update(self, x: float, y: float, now: Optional[float] = None) -> Optional[Tuple[str, float]]:
        ts = now if now is not None else time.monotonic()
        self._history.append((ts, x, y))

        # Prune points outside rolling time window
        cutoff = ts - self.window_seconds
        while self._history and self._history[0][0] < cutoff:
            self._history.popleft()

        if ts - self._last_swipe_ts < self.cooldown_seconds:
            return None
        if len(self._history) < 4:
            return None

        t0, x0, y0 = self._history[0]
        dt = ts - t0
        if dt < 0.08:
            return None

        dx = x - x0
        dy = y - y0
        abs_dx, abs_dy = abs(dx), abs(dy)
        dist = max(abs_dx, abs_dy)
        if dist < self.min_distance:
            return None

        # Clear direction dominance check
        if abs_dx > abs_dy * 1.45:
            swipe = "swipe_right" if dx > 0 else "swipe_left"
            conf = min(0.98, 0.65 + (abs_dx - self.min_distance) * 1.4)
        elif abs_dy > abs_dx * 1.45:
            swipe = "swipe_down" if dy > 0 else "swipe_up"
            conf = min(0.98, 0.65 + (abs_dy - self.min_distance) * 1.4)
        else:
            return None

        self._last_swipe_ts = ts
        self._history.clear()
        return swipe, round(conf, 3)

    def reset(self) -> None:
        self._history.clear()
