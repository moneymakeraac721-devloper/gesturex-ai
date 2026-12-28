# GestureX AI — System Architecture

## Overview

GestureX AI uses a **local-first, dual-tier architecture**:
1. **React + Vite + TypeScript Frontend** — Futuristic 3D glassmorphism interface hosting the Dashboard, Live Studio, Gesture Lab, Analytics, Settings, and 10 module workspaces.
2. **Local Python FastAPI Engine** — Single-owner computer vision pipeline, authenticated REST + WebSocket API, central command router, OS integration adapters, and ESP32 smart-home client.

## Data Flow

```text
Laptop Webcam
     │
     ▼
Single CameraManager (OpenCV thread, frame skipping, pause/resume)
     │
     ▼
MediaPipe Tasks Vision HandLandmarker (21 landmarks × up to 2 hands, handedness)
     │
     ▼
FingerDetector (orientation-aware, scale-invariant normalized geometry)
     │
     ▼
GestureRecognitionEngine (EMA smoothing + SwipeDetector + State Machine)
  UNKNOWN → DETECTED → STABLE → EXECUTED → COOLDOWN
     │
     ▼
Central CommandRouter (EXACTLY ONE active module, default DISARMED, Emergency Stop)
     │
     ├── 01 Virtual Mouse       (PyAutoGUI adapter, failsafe enabled)
     ├── 02 Volume Controller   (Pycaw Windows Core Audio adapter)
     ├── 03 Presentation        (Allowlisted keyboard shortcuts + laser pointer)
     ├── 04 Air Drawing         (Browser canvas coordinates, zero OS automation)
     ├── 05 3D Controller       (Browser Three.js / React Three Fiber controls)
     ├── 06 Smart Home          (ESP32 HTTP client + gas interlocks + ack checks)
     ├── 07 Sign Language       (Static vocabulary + custom cosine k-NN classifier)
     ├── 08 Gaming Arena        (Browser-only RPS, Reaction, Target games)
     ├── 09 Virtual Keyboard    (On-screen QWERTY + opt-in external typing)
     └── 10 Desktop Assistant   (Strict app/shortcut allowlist + brightness)
     │
     ▼
Authenticated WebSocket (/ws/gesture) + REST API
     │
     ▼
React UI (Zustand store, live overlays, Recharts real analytics)
```

## Key Design Principles
- **Single Camera Owner**: Only `CameraManager` opens `cv2.VideoCapture`. Modules subscribe to processed landmark/gesture events.
- **Zero Fake Data**: Missing hardware, unconfigured ESP32 endpoints, unavailable OS APIs, and empty analytics are reported honestly.
- **Default DISARMED**: Desktop automation and actuator commands require explicit arming (`ARMED`) and can be stopped instantly with `Ctrl+Shift+X` or the red STOP button.
- **Local-First Privacy**: Frames are processed in memory on the user's machine. Preview transport uses an authenticated local MJPEG endpoint (`/api/camera/stream`) and never uploads raw footage.
