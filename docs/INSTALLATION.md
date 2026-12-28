# GestureX AI — Installation Guide

## Requirements
- **OS**: Windows 10/11 (recommended for full Pycaw audio + brightness integration), macOS, or Linux.
- **Python**: 3.11, 3.12, or 3.13 (64-bit).
- **Node.js**: LTS (18+) with npm.
- **Hardware**: Laptop or USB webcam. Optional: ESP32 controller on the same LAN for Smart Home.

## Windows Quick Setup
1. Open a terminal inside the project root and run:
   ```cmd
   scripts\setup_windows.bat
   ```
2. Start both backend and frontend:
   ```cmd
   scripts\start_windows.bat
   ```
3. Copy the **LOCAL PAIRING CODE** printed in the backend console window.
4. Open `http://127.0.0.1:5173`, click **Launch GestureX**, click the engine status pill, and enter the pairing code.

## Manual Setup (Windows / Linux / macOS)

### 1. Backend
```bash
cd backend
python3 -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
```

Download the MediaPipe Hand Landmarker model (see `backend/models/README.md`):
```bash
curl -L -o models/hand_landmarker.task https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task
```

Start the engine:
```bash
python run.py
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

## Camera & Platform Notes
- **Windows**: Enable *Settings → Privacy & security → Camera → Let desktop apps access your camera*.
- **macOS**: Grant Camera and Accessibility permissions (for PyAutoGUI mouse/keyboard) to your terminal / IDE.
- **Linux**: Ensure user belongs to the `video` group (`ls /dev/video*`). `pycaw` volume control is Windows-only; on Linux/macOS the Volume Controller honestly reports unsupported API status.
- **Public Frontend Deployment (Vercel / Netlify)**:
  - Deploy `frontend/` using the included `vercel.json` or `netlify.toml`.
  - Set `VITE_ENGINE_URL` only if needed; by default users configure and pair to their own locally running `http://127.0.0.1:8000` engine.
  - Note: Public HTTPS pages connecting to `http://127.0.0.1` require browser allowance for mixed-content/private-network access or a local HTTPS setup. Never expose the local engine directly to the public internet.
