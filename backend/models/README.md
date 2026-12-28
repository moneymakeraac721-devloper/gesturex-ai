# MediaPipe Hand Landmarker Model Asset

GestureX AI uses the official **MediaPipe Tasks Vision Hand Landmarker** model (`hand_landmarker.task`).

This binary model file is intentionally excluded from Git so no stale or missing binary is committed.

## Download Instructions

Run from the `backend/` directory:

### Windows (PowerShell)
```powershell
Invoke-WebRequest -Uri "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task" -OutFile "models\hand_landmarker.task"
```

### Linux / macOS
```bash
curl -L -o models/hand_landmarker.task https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task
```

Or configure `GESTUREX_MODEL_PATH` in `.env` to point to an existing `hand_landmarker.task` file.

At startup, GestureX AI checks for the file and clearly reports `model_missing` if it is not found.
