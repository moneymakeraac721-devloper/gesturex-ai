# GestureX AI — QA Test Report

**Audit Date**: 2026-12-28  
**Environment**: Windows 11 (64-bit), Python 3.13.14, Node.js v26.7.0, npm 11.19.0, MediaPipe 1.0.0, OpenCV 5.0.0.93.

## Executive Summary
| Area | Executed | Passed | Failed | Skipped / Hardware-Blocked | Status |
|------|----------|--------|--------|----------------------------|--------|
| Backend Pytest Suite | 29 | 29 | 0 | 0 | **PASS** |
| Frontend Vitest Suite | 16 | 16 | 0 | 0 | **PASS** |
| Frontend TypeScript + Vite Build | 1 | 1 | 0 | 0 | **PASS** |
| Backend Python Compilation (`compileall`) | 1 | 1 | 0 | 0 | **PASS** |
| MediaPipe Model Load (`hand_landmarker.task`) | 1 | 1 | 0 | 0 | **PASS** |
| Real OS Adapter Probes (`pycaw`, `PyAutoGUI`) | 4 | 3 | 0 | 1 (Brightness WMI access denied in sandbox) | **PARTIAL** |
| Physical Webcam Capture (`cv2.VideoCapture`) | 3 | 0 | 0 | 3 (`DSHOW 0`, `MSMF 0/1` unavailable inside sandbox) | **NOT TESTED (Desktop Only)** |
| Physical ESP32 Smart Home Hardware | 0 | 0 | 0 | Simulated via `httpx.MockTransport` | **NOT TESTED (Hardware Required)** |

> **Honest Verification Note**: Automated tests use mocked camera frames (`FakeCapture`), synthetic 21-point landmarks, and simulated ESP32 HTTP responses (`httpx.MockTransport`). Real physical webcam tracking, lighting/angle accuracy evaluation, live browser rendering inspection, and physical ESP32 hardware actuation were not verified inside this sandboxed session and must be checked manually on the target laptop.

## Automated Tests Executed

### Backend (`python -m pytest -c backend/pytest.ini backend/tests -v` — 29/29 PASSED, 14.85s)
- `test_api_and_ws.py` (3): health public / auth required, module activation / duplicate rejection / allowlist rejection / emergency stop / analytics, WebSocket auth & ping/pong.
- `test_camera_manager.py` (3): start/capture/pause/resume/stop & release, unavailable camera error reporting, disconnect error transition.
- `test_command_router.py` (4): default `DISARMED`, single active module isolation, arm confirmation & emergency stop, emergency stop blocks routing.
- `test_gesture_recognition.py` (3): `UNKNOWN → DETECTED → STABLE → EXECUTED` single-shot guarantee, EMA smoother, swipe detector & cooldown.
- `test_security_and_regressions.py` (7): finite landmark validation (rejects NaN/Inf), `?token=` rejected on regular REST endpoints + security headers verified, ESP32 self-SSRF/metadata blocking & state reset on URL change, WebSocket origin/invalid-JSON/list/oversized `vk_char`/emergency stop checks, Virtual Mouse palm-scale pinch normalization & safe drag release, Gaming normalized pinch, Volume Controller COM read throttling.
- `test_sign_language.py` (1): sample capture, train/validation split, k-NN evaluation, disclaimer presence.
- `test_smart_home_safety.py` (4): link-local SSRF block, gas emergency blocks ON / allows Emergency OFF, motor confirmation & OFF acknowledgement check, timeout & replay protection.
- `test_vision_geometry.py` (4): open palm & closed fist (left & right hands), one/two fingers, palm scale / bbox / 63-dim ML normalization.

### Frontend (`npm --prefix frontend test` — 16/16 PASSED, 26.44s)
- `src/test/App.test.tsx` (4): `LandingPage`, `Dashboard` offline/DISARMED state, `Analytics` empty state, `SmartHome` DISCONNECTED state.
- `src/test/Routes.test.tsx` (12): All core pages and module workspaces render cleanly (`LiveStudio`, `GestureLab`, `Settings`, `About`, `VirtualMousePage`, `VolumeControllerPage`, `PresentationPage`, `AirDrawingPage`, `SignLanguagePage`, `GamingArenaPage`, `VirtualKeyboardPage`, `DesktopAssistantPage`).

### Production Build (`npm --prefix frontend run build` — PASSED, 36.07s)
- `tsc -b` passed with 0 errors.
- `vite build` transformed 3,153 modules and produced code-split chunks (`ThreeDScene`, `three`, `charts`, `motion`, `index`).

## OS & Hardware Probes Collected
- **Windows 11 Audio (`pycaw`)**: `available=True`, live volume `78.9%`, `muted=False`.
- **Mouse (`PyAutoGUI`)**: `available=True`, screen `(1920, 1080)`.
- **Keyboard (`PyAutoGUI`)**: `available=True`.
- **Brightness (`screen_brightness_control`)**: `available=False` (`Access is denied` inside sandbox; UI reports unsupported honestly).
- **Webcam (`cv2.VideoCapture`)**: `DSHOW(0)=False`, `MSMF(0)=False`, `MSMF(1)=False` inside sandbox.

## Deployment Readiness
- **Local Laptop Demo**: **READY** pending manual webcam/lighting test outside the sandbox.
- **Public Frontend Hosting (Vercel / Netlify)**: **CONFIGURED** (`vercel.json`, `netlify.toml`), not yet deployed live.
- **ESLINT Note**: No ESLint config is installed in `frontend/package.json`; TypeScript strict mode (`tsc -b`) and Vitest were executed instead.
