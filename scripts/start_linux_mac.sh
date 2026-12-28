#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "========================================================"
echo "  GESTUREX AI — Local Engine & Web Interface"
echo "========================================================"

if ! command -v python3 >/dev/null 2>&1; then
  echo "[ERROR] python3 is required (3.11+)."
  exit 1
fi
if ! command -v npm >/dev/null 2>&1; then
  echo "[ERROR] Node.js / npm is required."
  exit 1
fi

PY="python3"
if [ -x "$ROOT_DIR/backend/.venv/bin/python" ]; then
  PY="$ROOT_DIR/backend/.venv/bin/python"
fi

if [ ! -f "$ROOT_DIR/backend/models/hand_landmarker.task" ]; then
  echo "[WARN] hand_landmarker.task not found in backend/models/."
  echo "       Download it using backend/models/README.md for hand tracking."
fi

cleanup() {
  echo ""
  echo "Stopping GestureX AI processes..."
  kill "${BACKEND_PID:-}" "${FRONTEND_PID:-}" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "Starting Python CV Engine on http://127.0.0.1:8000 ..."
(cd "$ROOT_DIR/backend" && "$PY" run.py) &
BACKEND_PID=$!

sleep 2

echo "Starting React Frontend on http://127.0.0.1:5173 ..."
(cd "$ROOT_DIR/frontend" && npm run dev) &
FRONTEND_PID=$!

echo ""
echo "Backend  : http://127.0.0.1:8000"
echo "Frontend : http://127.0.0.1:5173"
echo "Copy the LOCAL PAIRING CODE printed above to pair the UI."
echo "Press Ctrl+C to stop both services."

wait
