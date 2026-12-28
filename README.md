# GESTUREX AI

**Your Hands. Your Commands. Your Digital World.**

GestureX AI is a full-stack, local-first AI computer vision and hand gesture recognition platform combining a futuristic 3D glassmorphism React interface with a locally running Python FastAPI + OpenCV + MediaPipe Tasks Vision engine.

---

## Key Features
- **Single Shared CV Engine**: One `CameraManager` thread owns the laptop webcam and drives MediaPipe `HandLandmarker` (21 landmarks × up to 2 hands).
- **Robust Gesture State Machine**: Orientation-aware 5-finger geometry, EMA smoothing, swipe velocity detection, and `UNKNOWN → DETECTED → STABLE → EXECUTED → COOLDOWN` duplicate prevention.
- **10 Integrated Modules**:
  1. **AI Virtual Mouse** — Smoothed cursor, left/right/double click, drag-and-drop, scroll, fist pause.
  2. **AI Volume Controller** — Windows Core Audio (`pycaw`) thumb-index scaling, mute/unmute.
  3. **Presentation Controller** — Swipe slides with deduplication, pause/resume, live laser pointer.
  4. **Air Drawing Studio** — Browser canvas with brush, eraser, colors, undo/redo, clear confirmation, PNG export.
  5. **3D Gesture Controller** — Interactive Three.js / React Three Fiber scene (rotate, zoom, two-hand scale, freeze).
  6. **Smart Home Control (ESP32)** — Authenticated HTTP client, gas emergency interlocks, ack verification, replay protection.
  7. **AI Sign Language** — Documented limited static vocabulary, custom landmark sample capture, k-NN training/evaluation & TTS.
  8. **Gesture Gaming Arena** — Browser-isolated Rock-Paper-Scissors, Reaction Challenge, and Target Aiming.
  9. **AI Virtual Keyboard** — On-screen QWERTY with pinch/dwell select & explicit opt-in for external OS typing.
  10. **AI Desktop Assistant** — Strict allowlist of apps, media keys, browser navigation, and supported brightness control.
- **Local-First Security**: Bound to `127.0.0.1`, explicit pairing code authentication, Origin validation, default `DISARMED` state, global emergency stop (`Ctrl+Shift+X`).
- **Real Analytics Only**: Recharts visualizations driven strictly by measured runtime events and FPS.

## Quick Start (Windows)
```cmd
scripts\setup_windows.bat
scripts\start_windows.bat
```
Open `http://127.0.0.1:5173`, pair using the **LOCAL PAIRING CODE** printed in the backend console, and start the camera inside **Live Studio**.

## Documentation
- [Installation Guide](docs/INSTALLATION.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [REST & WebSocket API](docs/API.md)
- [User Guide & Troubleshooting](docs/USER_GUIDE.md)
- [Development Status](DEVELOPMENT_STATUS.md)

## Running Tests
```bash
# Backend (22 automated tests — mocked camera frames & simulated ESP32 responses)
python -m pytest -c backend/pytest.ini backend/tests -v

# Frontend
cd frontend
npm test
npm run build
```

## Privacy & Limitations
- All webcam frames are processed locally and are not uploaded or stored by default.
- Automated tests use mocked camera frames and simulated ESP32 responses; verify live webcam and physical ESP32 hardware manually on your machine.
- The Sign Language module recognizes a small documented set of static hand poses and custom landmark samples — it is not a full ASL/ISL translator.
- System volume control via `pycaw` is supported on Windows only; other OSes display an honest unsupported status.

## Deployment
- **Frontend**: Ready for Vercel (`frontend/vercel.json`) or Netlify (`frontend/netlify.toml`).
- **Local Engine**: Always stays bound to `127.0.0.1` on the user's machine; never expose the engine directly to the public internet.
