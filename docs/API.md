# GestureX AI — REST & WebSocket API Contract

Base URL (default): `http://127.0.0.1:8000`  
Protocol version: `1`  
Authentication: Exchange the startup pairing code at `POST /api/auth/pair` for a short-lived HMAC-signed bearer token.

## REST Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/health` | Public | Engine liveness, protocol version, model status |
| `POST` | `/api/auth/pair` | Pairing Code | Exchange pairing code for bearer/WS token |
| `GET` | `/api/status` | Bearer | Full engine, camera, model, and safety state |
| `POST` | `/api/system/arm` | Bearer | Arm/disarm OS & hardware automation (`confirm: true` to arm) |
| `POST` | `/api/system/emergency-stop` | Bearer | Immediate global disarm, module deactivation & ESP32 emergency OFF |
| `GET` | `/api/camera/status` | Bearer | Shared webcam status & FPS |
| `POST` | `/api/camera/start` | Bearer | Start shared webcam capture & MediaPipe detector |
| `POST` | `/api/camera/stop` | Bearer | Release webcam cleanly |
| `POST` | `/api/camera/pause` | Bearer | Pause inference without releasing camera |
| `POST` | `/api/camera/resume` | Bearer | Resume inference |
| `GET` | `/api/camera/stream?mode=annotated&token=...` | Token | Authenticated MJPEG preview (`raw` \| `annotated` \| `landmarks`) |
| `GET` | `/api/modules` | Bearer | List all 10 modules and runtime availability |
| `POST` | `/api/modules/activate` | Bearer | Activate exactly one module |
| `POST` | `/api/modules/deactivate` | Bearer | Deactivate current module |
| `POST` | `/api/modules/presentation/shortcuts` | Bearer | Configure presentation shortcut keys |
| `POST` | `/api/modules/virtual-keyboard/external-typing` | Bearer | Explicit opt-in toggle for external OS typing |
| `POST` | `/api/modules/desktop-assistant/action` | Bearer | Run strictly allowlisted desktop action |
| `GET` | `/api/gestures` | Bearer | List available gestures & module mappings |
| `POST` | `/api/gestures/configure` | Bearer | Update mappings, hold time, cooldown, confidence threshold |
| `GET` | `/api/settings` | Bearer | Read settings (ESP32 token masked) |
| `PUT` | `/api/settings` | Bearer | Validate & persist settings |
| `POST` | `/api/settings/reset` | Bearer | Reset all settings to safe defaults |
| `GET` | `/api/smart-home/status?probe=false` | Bearer | Cached or live-probed ESP32 state & history |
| `POST` | `/api/smart-home/command` | Bearer | Submit validated command with `command_id` replay protection |
| `GET` | `/api/sign-language/info` | Bearer | Vocabulary, disclaimer, sample counts, model metrics |
| `POST` | `/api/sign-language/samples` | Bearer | Store normalized 21-landmark sample |
| `POST` | `/api/sign-language/train` | Bearer | Train & evaluate cosine k-NN classifier |
| `DELETE` | `/api/sign-language/dataset` | Bearer | Clear custom sign dataset & model |
| `GET` | `/api/analytics/session` | Bearer | Real measured FPS, event counts, command success/failure |
| `DELETE` | `/api/analytics/session` | Bearer | Clear local analytics history |

## WebSocket Endpoint: `ws://127.0.0.1:8000/ws/gesture`

Authenticate using `?token=<bearer_token>` or send `{"type": "auth", "token": "..."}` as the first frame within 5 seconds. Origin headers are validated against `GESTUREX_ALLOWED_ORIGINS`.

### Server → Client Events (all include `version: 1` and ISO-8601 `timestamp`)
- `engine_status` — Camera, active module, armed state, emergency stop status.
- `tracking_update` — Throttled (~25 Hz) FPS, hand count, 21-landmark arrays, finger states, current gesture.
- `gesture_detected` — Gesture transition/execution payload:
  ```json
  {
    "type": "gesture_detected",
    "version": 1,
    "timestamp": "2026-12-28T13:30:00+00:00",
    "module": "virtual_mouse",
    "gesture": "pinch_index",
    "confidence": 0.94,
    "state": "EXECUTED",
    "hand": "right",
    "is_one_shot": true
  }
  ```
- `active_module`, `module_result`, `command_ack`, `smart_home_status`, `emergency_stop`, `heartbeat`, `error`.

### Client → Server Messages
- `{"type": "ping"}` → responds with `{"type": "pong"}`
- `{"type": "get_status"}` → sends fresh `engine_status`
- `{"type": "emergency_stop"}` → triggers immediate global emergency stop
- `{"type": "vk_char", "char": "a"}` → sends single printable ASCII char ONLY when external typing is opted-in AND system is ARMED
