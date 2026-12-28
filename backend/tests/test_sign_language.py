"""Automated tests for Sign Language dataset collection, split, training & evaluation."""

from __future__ import annotations

from pathlib import Path

from app.modules.sign_language import SignLanguageModule
from tests.test_vision_geometry import build_synthetic_hand


def test_sign_language_capture_train_evaluate(tmp_path: Path):
    mod = SignLanguageModule(
        dataset_path=tmp_path / "dataset.json",
        model_path=tmp_path / "model.json",
    )
    palm = build_synthetic_hand(True, True, True, True, True)
    fist = build_synthetic_hand(False, False, False, False, False)

    for _ in range(5):
        mod.add_sample("HELLO", palm)
        mod.add_sample("STOP", fist)

    res = mod.train(validation_ratio=0.3, k_neighbors=3)
    assert res["ok"] is True
    assert res["version"] == "knn-v1"
    assert res["validation_accuracy"] == 100.0
    assert res["val_count"] >= 2

    info = mod.get_dataset_info()
    assert info["total_samples"] == 10
    assert "does NOT perform complete" in info["disclaimer"]
