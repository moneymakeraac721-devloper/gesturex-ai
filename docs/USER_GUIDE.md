# GestureX AI — User Guide

## Getting Started
1. Launch the backend and frontend (`scripts\start_windows.bat` or `scripts/start_linux_mac.sh`).
2. Open the web app at `http://127.0.0.1:5173`.
3. Click the **Engine Unpaired** pill in the top bar and enter the 6-character pairing code from the backend console.
4. Go to **Live Studio** and click **Start Camera**. Confirm your hand skeleton and finger states track cleanly.

## Safety Controls
- **DISARMED (Default)**: Browser-only modules (Air Drawing, 3D Controller, Gaming Arena, Sign Language, Virtual Keyboard preview) work safely without touching your OS.
- **ARMED**: Required for Virtual Mouse, Volume Controller, Presentation Controller, Smart Home ON/toggle commands, and Desktop Assistant actions. Clicking **ARMED** shows an explicit confirmation dialog.
- **Emergency Stop**: Press **`Ctrl + Shift + X`** anywhere or click the red **STOP** button to instantly disarm automation, deactivate the active module, and send Emergency OFF if an ESP32 is connected.

## ESP32 Smart Home Endpoint Expectations
To connect physical hardware over HTTP, configure your ESP32 base URL in **Settings → Smart Home** (e.g., `http://192.168.1.50`) and optional auth token. Expected endpoints on the ESP32:
- `GET /status` → returns `{"devices": {"light": false, "fan": false, "motor": false, "exhaust_fan": false}, "gas_emergency": false, "physical_override": false}`
- `POST /command` → receives `{"command_id": "...", "device": "...", "action": "..."}` and must return `{"acknowledged": true, "state": false}`

## Troubleshooting
- **Webcam not detected / already in use**: Close Zoom/Teams/browser tabs using the camera, or change **Camera Index** in Settings (`0`, `1`, `2`).
- **`model_missing` warning**: Download `hand_landmarker.task` into `backend/models/` as documented in `backend/models/README.md`.
- **Volume Controller shows unavailable**: Pycaw uses Windows Core Audio and is Windows-only.
- **ESP32 shows `DISCONNECTED` or timeout**: Verify both devices share the same LAN, check firewall rules, and click **Diagnostics**.
- **Duplicate/accidental gesture triggers**: Open **Gesture Lab** and raise **Hold Duration** (e.g., 350 ms) or **Cooldown** (e.g., 850 ms).
