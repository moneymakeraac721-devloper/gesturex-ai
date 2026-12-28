"""OpenCV frame preprocessing and overlay annotation utilities."""

from __future__ import annotations

from typing import List, Optional, Tuple

import cv2
import numpy as np

from app.schemas import GestureEvent, HandData
from app.vision.landmarks import FINGERTIP_INDICES, HAND_CONNECTIONS


class FrameProcessor:
    """Prepares frames for MediaPipe inference and renders optional annotated previews."""

    @staticmethod
    def prepare_frame(frame: np.ndarray, mirror: bool = True, scale: float = 1.0) -> Tuple[np.ndarray, np.ndarray]:
        """Returns (bgr_display_frame, rgb_inference_frame)."""
        bgr = cv2.flip(frame, 1) if mirror else frame
        if 0.3 <= scale < 0.99:
            new_w = max(160, int(bgr.shape[1] * scale))
            new_h = max(120, int(bgr.shape[0] * scale))
            small = cv2.resize(bgr, (new_w, new_h), interpolation=cv2.INTER_LINEAR)
            rgb = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)
        else:
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        return bgr, np.ascontiguousarray(rgb)

    @staticmethod
    def draw_overlay(
        frame: np.ndarray,
        hands: List[HandData],
        gesture: Optional[GestureEvent] = None,
        fps: float = 0.0,
        landmarks_only: bool = False,
    ) -> np.ndarray:
        """Draws 21-landmark skeleton, fingertip indicators, bounding boxes, and gesture badge."""
        h, w = frame.shape[:2]
        if landmarks_only:
            canvas = np.zeros((h, w, 3), dtype=np.uint8)
            canvas[:] = (16, 12, 8)  # Deep navy BGR
            # Subtle grid
            for gx in range(0, w, 40):
                cv2.line(canvas, (gx, 0), (gx, h), (35, 28, 20), 1)
            for gy in range(0, h, 40):
                cv2.line(canvas, (0, gy), (w, gy), (35, 28, 20), 1)
        else:
            canvas = frame.copy()

        for hand in hands:
            if len(hand.landmarks) < 21:
                continue
            pts = [(int(lm.x * w), int(lm.y * h)) for lm in hand.landmarks]
            color_line = (255, 210, 40) if hand.handedness == "right" else (245, 110, 200)  # Cyan / Purple BGR

            # Bounding box
            if len(hand.bbox) == 4:
                x1, y1, x2, y2 = hand.bbox
                bx1, by1 = max(0, int(x1 * w) - 10), max(0, int(y1 * h) - 10)
                bx2, by2 = min(w - 1, int(x2 * w) + 10), min(h - 1, int(y2 * h) + 10)
                cv2.rectangle(canvas, (bx1, by1), (bx2, by2), color_line, 1, cv2.LINE_AA)
                label = f"{hand.handedness.upper()} {hand.score * 100:.0f}%"
                cv2.putText(
                    canvas,
                    label,
                    (bx1, max(18, by1 - 8)),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.5,
                    color_line,
                    1,
                    cv2.LINE_AA,
                )

            # Skeleton connections
            for start_idx, end_idx in HAND_CONNECTIONS:
                if start_idx < len(pts) and end_idx < len(pts):
                    cv2.line(canvas, pts[start_idx], pts[end_idx], color_line, 2, cv2.LINE_AA)

            # Landmark joints & highlighted fingertips
            for idx, (px, py) in enumerate(pts):
                if idx in FINGERTIP_INDICES:
                    cv2.circle(canvas, (px, py), 7, (255, 255, 255), -1, cv2.LINE_AA)
                    cv2.circle(canvas, (px, py), 9, color_line, 2, cv2.LINE_AA)
                else:
                    cv2.circle(canvas, (px, py), 3, (255, 240, 220), -1, cv2.LINE_AA)

        # HUD strip
        overlay_text = f"FPS: {fps:.1f} | Hands: {len(hands)}"
        if gesture and gesture.name != "none":
            overlay_text += f" | {gesture.name.upper()} ({gesture.confidence * 100:.0f}%) [{gesture.state.value}]"
        cv2.rectangle(canvas, (8, 8), (min(w - 8, 12 + len(overlay_text) * 9), 36), (18, 14, 10), -1)
        cv2.putText(
            canvas,
            overlay_text,
            (14, 27),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.48,
            (255, 235, 190),
            1,
            cv2.LINE_AA,
        )
        return canvas

    @staticmethod
    def encode_jpeg(frame: np.ndarray, quality: int = 72) -> Optional[bytes]:
        quality = max(30, min(95, int(quality)))
        ok, buf = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
        if not ok:
            return None
        return buf.tobytes()
