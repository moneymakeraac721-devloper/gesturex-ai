# GestureX AI — Security Audit

**Audit Date**: 2026-12-28  
**Overall Local-First Security Posture**: **HARDENED (PASS for local development & demo)**

## Controls Verified

| Control | Implementation | Status |
|---------|----------------|--------|
| Localhost Binding | Defaults to `127.0.0.1:8000` (`config.py`) | **PASS** |
| Pairing Authentication | Startup 6-char pairing code exchanged via `POST /api/auth/pair` for HMAC-SHA256 signed expiring token | **PASS** |
| Bearer Token Hygiene | Regular REST endpoints strictly require `Authorization: Bearer` header; `?token=` restricted exclusively to `/api/camera/stream` (`<img>` MJPEG) | **PASS** (hardened in BUG-007) |
| WebSocket Origin Validation | Checked against `GESTUREX_ALLOWED_ORIGINS` before handshake; rejects disallowed origins (`4403`) | **PASS** (regression tested) |
| WebSocket Payload Validation | Rejects malformed JSON, non-object JSON, oversized `vk_char` strings, and enforces keystroke rate limiting | **PASS** (hardened in BUG-013) |
| Default Safe State | Command Router initializes **DISARMED** with no active module | **PASS** |
| Emergency Stop | Global `Ctrl+Shift+X` + STOP button + REST & WS unified handler disarms immediately and triggers ESP32 Emergency OFF | **PASS** (unified in BUG-004) |
| Arbitrary Command Execution | Desktop Assistant uses strict allowlist (`ALLOWLISTED_APPS` + `ALLOWED_KEYS`), `subprocess.Popen(..., shell=False)` — zero shell execution | **PASS** |
| Replay Protection | `command_id` TTL deduplication in `SecurityManager` and `ESP32Client` | **PASS** |
| Smart Home SSRF Guard | Blocks `file://`/non-HTTP schemes, link-local (`169.254.0.0/16`), unspecified (`0.0.0.0`), cloud metadata hostnames, and loopback on engine port | **PASS** (hardened in BUG-008) |
| Hardware Safety Interlocks | Gas emergency blocks ON/toggle; motor ON requires confirmation; OFF requires explicit ESP32 state acknowledgement | **PASS** |
| Input Finite Validation | `LandmarkPoint` rejects `NaN` / `Inf` | **PASS** (hardened in BUG-012) |
| HTTP Security Headers | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` on `/api/*` | **PASS** (added in BUG-011) |
| Secret Handling | `.env`, `backend/data/`, and `*.task` excluded in `.gitignore`; ESP32 auth token masked in `GET /api/settings` | **PASS** |
| Privacy | All frames processed in memory locally; no raw footage uploaded or saved to disk | **PASS** |

## Residual Security Recommendations
- When pairing over a public HTTPS frontend pointing to localhost, prefer a local TLS certificate rather than disabling browser mixed-content protections.
- Replace random per-run `GESTUREX_TOKEN_SECRET` with a persistent secret only if you explicitly need tokens to survive backend restarts.
- Add OS-level firewall restriction if deploying on shared university/office Wi-Fi so port `8000` stays strictly loopback-bound.
