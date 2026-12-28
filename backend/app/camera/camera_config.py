"""Camera configuration dataclass."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass
class CameraRuntimeConfig:
    camera_index: int = 0
    width: int = 640
    height: int = 480
    target_fps: int = 30
    preview_quality: int = 72
    mirror_preview: bool = True
    performance_mode: str = "balanced"  # performance | balanced | high_quality

    @property
    def processing_scale(self) -> float:
        if self.performance_mode == "performance":
            return 0.75
        if self.performance_mode == "high_quality":
            return 1.0
        return 1.0
