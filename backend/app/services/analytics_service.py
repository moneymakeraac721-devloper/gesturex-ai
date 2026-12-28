"""Real event analytics service — zero fabricated data."""

from __future__ import annotations

import json
import os
import threading
import time
from collections import Counter, deque
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Deque, Dict, List

from app.config import config
from app.schemas import utc_now_iso
from app.utils.logging_utils import get_logger

logger = get_logger(__name__)


class AnalyticsService:
    """Tracks real gesture detections, command executions, FPS samples, and sessions."""

    def __init__(self, path: Path | None = None, retention_days: int = 30) -> None:
        self._path = path or config.analytics_file
        self._retention_days = retention_days
        self._lock = threading.RLock()
        self._session_started_at = time.monotonic()
        self._session_started_iso = utc_now_iso()
        self._fps_samples: Deque[Dict[str, Any]] = deque(maxlen=120)
        self._last_fps_sample_ts = 0.0
        self._recent_events: Deque[Dict[str, Any]] = deque(maxlen=100)
        self._persisted = self._load()
        self._persisted["total_sessions"] = int(self._persisted.get("total_sessions", 0)) + 1
        self._persisted.setdefault("sessions", []).append(
            {"started_at": self._session_started_iso, "events": 0, "commands_ok": 0, "commands_failed": 0}
        )
        self._prune()
        self._save()

    def _empty_state(self) -> Dict[str, Any]:
        return {
            "total_sessions": 0,
            "total_gesture_events": 0,
            "commands_succeeded": 0,
            "commands_failed": 0,
            "gesture_counts": {},
            "module_counts": {},
            "sessions": [],
            "updated_at": utc_now_iso(),
        }

    def _load(self) -> Dict[str, Any]:
        if not self._path.exists():
            return self._empty_state()
        try:
            data = json.loads(self._path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                base = self._empty_state()
                base.update(data)
                return base
        except Exception as exc:
            logger.warning("Failed to load analytics from %s: %s", self._path, exc)
        return self._empty_state()

    def _save(self) -> None:
        try:
            self._path.parent.mkdir(parents=True, exist_ok=True)
            self._persisted["updated_at"] = utc_now_iso()
            tmp_path = self._path.with_suffix(self._path.suffix + ".tmp")
            tmp_path.write_text(json.dumps(self._persisted, indent=2), encoding="utf-8")
            os.replace(tmp_path, self._path)
        except Exception as exc:
            logger.error("Failed to persist analytics to %s: %s", self._path, exc)

    def _prune(self) -> None:
        cutoff = datetime.now(timezone.utc) - timedelta(days=self._retention_days)
        kept = []
        for s in self._persisted.get("sessions", []):
            try:
                ts = datetime.fromisoformat(str(s.get("started_at", "")).replace("Z", "+00:00"))
                if ts >= cutoff:
                    kept.append(s)
            except Exception:
                continue
        self._persisted["sessions"] = kept[-100:]

    def record_gesture(self, gesture: str, module: str | None, confidence: float, hand: str) -> None:
        if not gesture or gesture == "none":
            return
        with self._lock:
            self._persisted["total_gesture_events"] += 1
            gc = self._persisted["gesture_counts"]
            gc[gesture] = int(gc.get(gesture, 0)) + 1
            if module:
                mc = self._persisted["module_counts"]
                mc[module] = int(mc.get(module, 0)) + 1
            if self._persisted["sessions"]:
                self._persisted["sessions"][-1]["events"] = int(
                    self._persisted["sessions"][-1].get("events", 0)
                ) + 1
            self._recent_events.appendleft(
                {
                    "timestamp": utc_now_iso(),
                    "kind": "gesture",
                    "gesture": gesture,
                    "module": module or "none",
                    "confidence": round(float(confidence), 3),
                    "hand": hand,
                }
            )
            if self._persisted["total_gesture_events"] % 10 == 0:
                self._save()

    def record_command(self, module: str, action: str, success: bool, detail: str = "") -> None:
        with self._lock:
            key = "commands_succeeded" if success else "commands_failed"
            self._persisted[key] = int(self._persisted.get(key, 0)) + 1
            if self._persisted["sessions"]:
                skey = "commands_ok" if success else "commands_failed"
                self._persisted["sessions"][-1][skey] = int(
                    self._persisted["sessions"][-1].get(skey, 0)
                ) + 1
            mc = self._persisted["module_counts"]
            mc[module] = int(mc.get(module, 0)) + 1
            self._recent_events.appendleft(
                {
                    "timestamp": utc_now_iso(),
                    "kind": "command",
                    "module": module,
                    "action": action,
                    "success": success,
                    "detail": detail,
                }
            )
            self._save()

    def record_fps(self, fps: float) -> None:
        now = time.monotonic()
        if now - self._last_fps_sample_ts < 1.0:
            return
        with self._lock:
            self._last_fps_sample_ts = now
            self._fps_samples.append(
                {"timestamp": utc_now_iso(), "fps": round(max(0.0, float(fps)), 1)}
            )

    def get_summary(self) -> Dict[str, Any]:
        with self._lock:
            duration_s = round(max(0.0, time.monotonic() - self._session_started_at), 1)
            total_cmd = int(self._persisted.get("commands_succeeded", 0)) + int(
                self._persisted.get("commands_failed", 0)
            )
            success_rate = (
                round((int(self._persisted["commands_succeeded"]) / total_cmd) * 100.0, 1)
                if total_cmd > 0
                else None
            )
            fps_vals = [sample["fps"] for sample in self._fps_samples if sample["fps"] > 0]
            avg_fps = round(sum(fps_vals) / len(fps_vals), 1) if fps_vals else None

            gesture_dist = [
                {"name": k, "count": v}
                for k, v in Counter(self._persisted.get("gesture_counts", {})).most_common(12)
            ]
            module_usage = [
                {"name": k, "count": v}
                for k, v in Counter(self._persisted.get("module_counts", {})).most_common(12)
            ]

            return {
                "session_started_at": self._session_started_iso,
                "session_duration_seconds": duration_s,
                "total_sessions": int(self._persisted.get("total_sessions", 0)),
                "total_gesture_events": int(self._persisted.get("total_gesture_events", 0)),
                "commands_succeeded": int(self._persisted.get("commands_succeeded", 0)),
                "commands_failed": int(self._persisted.get("commands_failed", 0)),
                "command_success_rate": success_rate,
                "average_fps": avg_fps,
                "fps_history": list(self._fps_samples),
                "gesture_distribution": gesture_dist,
                "module_usage": module_usage,
                "sessions": list(self._persisted.get("sessions", []))[-20:],
                "recent_activity": list(self._recent_events)[:30],
            }

    def clear(self) -> None:
        with self._lock:
            self._persisted = self._empty_state()
            self._persisted["total_sessions"] = 1
            self._persisted["sessions"] = [
                {"started_at": self._session_started_iso, "events": 0, "commands_ok": 0, "commands_failed": 0}
            ]
            self._fps_samples.clear()
            self._recent_events.clear()
            self._save()


analytics_service = AnalyticsService(retention_days=config.analytics_retention_days)
