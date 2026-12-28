"""Sign Language dataset collection, training, and evaluation endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from app.schemas import SignSampleCaptureRequest, SignTrainRequest
from app.services.engine_service import engine_service
from app.services.security import require_auth

router = APIRouter(prefix="/api/sign-language", tags=["sign-language"])


@router.get("/info")
async def get_sign_info(_user: dict = Depends(require_auth)) -> dict:
    return engine_service.router.sign_language.get_dataset_info()


@router.post("/samples")
async def capture_sign_sample(body: SignSampleCaptureRequest, _user: dict = Depends(require_auth)) -> dict:
    try:
        return engine_service.router.sign_language.add_sample(body.label, body.landmarks)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/train")
async def train_sign_model(body: SignTrainRequest, _user: dict = Depends(require_auth)) -> dict:
    res = engine_service.router.sign_language.train(
        validation_ratio=body.validation_ratio,
        k_neighbors=body.k_neighbors,
    )
    if not res.get("ok"):
        raise HTTPException(status_code=400, detail=res.get("message", "Training failed."))
    return res


@router.delete("/dataset")
async def clear_sign_dataset(_user: dict = Depends(require_auth)) -> dict:
    engine_service.router.sign_language.clear_dataset()
    return {"ok": True, "message": "Sign language dataset and trained model cleared."}
