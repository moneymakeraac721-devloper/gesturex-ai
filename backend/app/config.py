"""Centralized configuration for the GestureX AI local engine."""

from __future__ import annotations

import os
import secrets
from pathlib import Path
from typing import List

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent

# Load .env from project root or backend/ without overriding explicit env vars
load_dotenv(PROJECT_ROOT / ".env", override=False)
load_dotenv(BASE_DIR / ".env", override=False)


def _split_csv(value: str, fallback: List[str]) -> List[str]:
    items = [item.strip() for item in value.split(",") if item.strip()]
    return items or fallback


def _resolve_path(raw: str, base: Path) -> Path:
    path = Path(raw)
    if path.is_absolute():
        return path
    return (base / path).resolve()


class EngineConfig:
    """Immutable-style startup configuration resolved from environment."""

    def __init__(self) -> None:
        self.host: str = os.getenv("GESTUREX_HOST", "127.0.0.1").strip() or "127.0.0.1"
        self.port: int = int(os.getenv("GESTUREX_PORT", "8000"))

        default_origins = [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:4173",
            "http://127.0.0.1:4173",
        ]
        self.allowed_origins: List[str] = _split_csv(
            os.getenv("GESTUREX_ALLOWED_ORIGINS", ""), default_origins
        )

        # Explicit pairing code (random 6-digit-like alphanumeric if unset)
        env_pairing = os.getenv("GESTUREX_PAIRING_CODE", "").strip()
        self.pairing_code: str = env_pairing if env_pairing else self._generate_pairing_code()
        self.pairing_code_from_env: bool = bool(env_pairing)

        # HMAC secret for short-lived local tokens
        env_secret = os.getenv("GESTUREX_TOKEN_SECRET", "").strip()
        self.token_secret: str = env_secret if env_secret else secrets.token_urlsafe(32)
        self.token_ttl_seconds: int = max(300, int(os.getenv("GESTUREX_TOKEN_TTL_SECONDS", "3600")))

        # Camera defaults
        self.camera_index: int = int(os.getenv("GESTUREX_CAMERA_INDEX", "0"))
        self.camera_width: int = int(os.getenv("GESTUREX_CAMERA_WIDTH", "640"))
        self.camera_height: int = int(os.getenv("GESTUREX_CAMERA_HEIGHT", "480"))
        self.camera_fps: int = int(os.getenv("GESTUREX_CAMERA_FPS", "30"))

        # MediaPipe Hand Landmarker model
        raw_model = os.getenv("GESTUREX_MODEL_PATH", "models/hand_landmarker.task").strip()
        self.model_path: Path = _resolve_path(raw_model, BASE_DIR)

        # Data directory (gitignored)
        self.data_dir: Path = BASE_DIR / "data"
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.settings_file: Path = self.data_dir / "settings.json"
        self.analytics_file: Path = self.data_dir / "analytics.json"
        self.sign_dataset_file: Path = self.data_dir / "sign_dataset.json"
        self.sign_model_file: Path = self.data_dir / "sign_model.json"

        # ESP32 Smart Home defaults
        self.esp32_base_url: str = os.getenv("GESTUREX_ESP32_BASE_URL", "").strip()
        self.esp32_auth_token: str = os.getenv("GESTUREX_ESP32_AUTH_TOKEN", "").strip()
        self.esp32_timeout_seconds: float = float(os.getenv("GESTUREX_ESP32_TIMEOUT_SECONDS", "4.0"))
        self.esp32_protocol: str = os.getenv("GESTUREX_ESP32_PROTOCOL", "http").strip().lower()

        # Analytics retention
        self.analytics_retention_days: int = max(1, int(os.getenv("GESTUREX_ANALYTICS_RETENTION_DAYS", "30")))

        # Logging
        self.log_level: str = os.getenv("GESTUREX_LOG_LEVEL", "INFO").upper()

    @staticmethod
    def _generate_pairing_code() -> str:
        alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        return "".join(secrets.choice(alphabet) for _ in range(6))


config = EngineConfig()
