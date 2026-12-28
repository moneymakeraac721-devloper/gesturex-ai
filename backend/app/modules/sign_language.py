"""Module 07: AI Sign Language Recognition — documented static vocabulary & trainable k-NN model."""

from __future__ import annotations

import json
import math
import random
import threading
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from app.config import config
from app.modules.base import BaseModule
from app.schemas import GestureEvent, HandData, LandmarkPoint, ModuleId, utc_now_iso
from app.vision.landmarks import normalize_landmarks_for_ml

# Documented limited static sign vocabulary baseline
STATIC_VOCABULARY: Dict[str, str] = {
    "HELLO": "Open palm facing camera",
    "STOP": "Closed fist / palm hold",
    "ONE": "Single index finger raised",
    "PEACE": "Two fingers raised (index + middle)",
    "THREE": "Three fingers raised",
    "FOUR": "Four fingers raised",
    "FIVE": "All five fingers extended",
    "OK": "Thumb-index pinch with other fingers extended",
    "YES": "Thumbs up gesture",
    "NO": "Thumbs down gesture",
}

LIMITATION_DISCLAIMER = (
    "This module recognizes a small documented set of static hand poses and user-recorded "
    "landmark samples. It does NOT perform complete ASL/ISL/sign-language translation, "
    "which requires dynamic motion sequences, facial expressions, non-manual markers, and grammar."
)


def _cosine_similarity(a: List[float], b: List[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na < 1e-8 or nb < 1e-8:
        return 0.0
    return dot / (na * nb)


class SignLanguageModule(BaseModule):
    module_id = ModuleId.SIGN_LANGUAGE
    display_name = "AI Sign Language"
    description = "Limited static hand-sign recognition with custom landmark dataset capture and evaluation."
    requires_arm = False

    def __init__(self, dataset_path: Optional[Path] = None, model_path: Optional[Path] = None) -> None:
        self._dataset_path = dataset_path or config.sign_dataset_file
        self._model_path = model_path or config.sign_model_file
        self._lock = threading.RLock()
        self._samples: List[Dict[str, Any]] = self._load_json(self._dataset_path, [])
        self._model: Optional[Dict[str, Any]] = self._load_json(self._model_path, None)
        self._last_prediction: Optional[Dict[str, Any]] = None

    @staticmethod
    def _load_json(path: Path, default: Any) -> Any:
        if not path.exists():
            return default
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            return default

    @staticmethod
    def _save_json(path: Path, data: Any) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data, indent=2), encoding="utf-8")

    def add_sample(self, label: str, landmarks: List[LandmarkPoint]) -> Dict[str, Any]:
        clean_label = label.strip().upper().replace(" ", "_")[:32]
        features = normalize_landmarks_for_ml(landmarks)
        sample = {
            "label": clean_label,
            "features": [round(v, 5) for v in features],
            "captured_at": utc_now_iso(),
        }
        with self._lock:
            self._samples.append(sample)
            self._save_json(self._dataset_path, self._samples)
            counts = dict(Counter(s["label"] for s in self._samples))
        return {"ok": True, "label": clean_label, "total_samples": len(self._samples), "label_counts": counts}

    def clear_dataset(self) -> None:
        with self._lock:
            self._samples = []
            self._model = None
            if self._dataset_path.exists():
                self._dataset_path.unlink(missing_ok=True)
            if self._model_path.exists():
                self._model_path.unlink(missing_ok=True)

    def _predict_knn(self, features: List[float], train_set: List[Dict[str, Any]], k: int) -> Tuple[str, float]:
        scored = [(_cosine_similarity(features, s["features"]), s["label"]) for s in train_set]
        scored.sort(key=lambda item: item[0], reverse=True)
        top = scored[: max(1, min(k, len(scored)))]
        if not top:
            return "UNKNOWN", 0.0
        votes: Dict[str, float] = {}
        for sim, lbl in top:
            votes[lbl] = votes.get(lbl, 0.0) + max(0.0, sim)
        best_label, best_score = max(votes.items(), key=lambda kv: kv[1])
        total = sum(votes.values()) or 1.0
        confidence = max(0.0, min(0.99, (best_score / total) * max(0.0, top[0][0])))
        return best_label, round(confidence, 3)

    def train(self, validation_ratio: float = 0.25, k_neighbors: int = 3) -> Dict[str, Any]:
        with self._lock:
            samples = list(self._samples)
        if len(samples) < 6:
            return {
                "ok": False,
                "message": "Capture at least 6 labeled samples across 2+ signs before training.",
            }
        labels = list(Counter(s["label"] for s in samples).keys())
        if len(labels) < 2:
            return {
                "ok": False,
                "message": "Need at least 2 distinct sign labels to train and evaluate a classifier.",
            }

        rng = random.Random(42)
        shuffled = list(samples)
        rng.shuffle(shuffled)
        val_size = max(1, int(len(shuffled) * validation_ratio))
        val_set = shuffled[:val_size]
        train_set = shuffled[val_size:]
        if not train_set:
            return {"ok": False, "message": "Not enough samples for train/validation split."}

        correct = 0
        for sample in val_set:
            pred, _ = self._predict_knn(sample["features"], train_set, k_neighbors)
            if pred == sample["label"]:
                correct += 1
        accuracy = round((correct / len(val_set)) * 100.0, 1)

        version = f"knn-v{(int(self._model.get('version_num', 0)) + 1) if self._model else 1}"
        model_data = {
            "version": version,
            "version_num": (int(self._model.get("version_num", 0)) + 1) if self._model else 1,
            "algorithm": "cosine-knn",
            "k_neighbors": k_neighbors,
            "trained_at": utc_now_iso(),
            "train_count": len(train_set),
            "val_count": len(val_set),
            "validation_accuracy": accuracy,
            "labels": sorted(labels),
            "samples": samples,
        }
        with self._lock:
            self._model = model_data
            self._save_json(self._model_path, model_data)
        return {
            "ok": True,
            "version": version,
            "validation_accuracy": accuracy,
            "train_count": len(train_set),
            "val_count": len(val_set),
            "labels": sorted(labels),
        }

    def predict(self, hand: HandData, gesture: GestureEvent) -> Dict[str, Any]:
        # Prefer trained custom k-NN model if present
        with self._lock:
            model = self._model
        if model and len(hand.landmarks) == 21 and model.get("samples"):
            features = normalize_landmarks_for_ml(hand.landmarks)
            label, conf = self._predict_knn(features, model["samples"], int(model.get("k_neighbors", 3)))
            if conf >= 0.45:
                return {"sign": label, "confidence": conf, "source": f"trained:{model['version']}"}

        # Fallback documented static rule-based vocabulary
        rule_map = {
            "open_palm": "HELLO",
            "fist": "STOP",
            "one_finger": "ONE",
            "two_fingers": "PEACE",
            "three_fingers": "THREE",
            "four_fingers": "FOUR",
            "ok_sign": "OK",
            "thumbs_up": "YES",
            "thumbs_down": "NO",
        }
        sign = rule_map.get(gesture.name)
        if sign:
            return {"sign": sign, "confidence": round(gesture.confidence, 3), "source": "rule_baseline"}
        return {"sign": "", "confidence": 0.0, "source": "none"}

    def handle_frame(
        self,
        hands: List[HandData],
        gesture: GestureEvent,
        armed: bool,
        mappings: Dict[str, str],
    ) -> Optional[Dict[str, Any]]:
        if not hands:
            return None
        pred = self.predict(hands[0], gesture)
        if not pred["sign"]:
            return None
        self._last_prediction = pred
        return {"module": self.module_id.value, **pred}

    def get_dataset_info(self) -> Dict[str, Any]:
        with self._lock:
            counts = dict(Counter(s["label"] for s in self._samples))
            model_summary = None
            if self._model:
                model_summary = {
                    k: v for k, v in self._model.items() if k != "samples"
                }
            return {
                "vocabulary": STATIC_VOCABULARY,
                "disclaimer": LIMITATION_DISCLAIMER,
                "total_samples": len(self._samples),
                "label_counts": counts,
                "model": model_summary,
                "last_prediction": self._last_prediction,
            }

    def get_status(self) -> Dict[str, Any]:
        info = self.get_dataset_info()
        return {
            **super().get_status(),
            "status_detail": f"Active ({info['model']['version']})" if info["model"] else "Rule baseline active",
            "sign_info": info,
        }
