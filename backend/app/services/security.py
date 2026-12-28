"""Local pairing authentication, origin checks, and command replay protection."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
from collections import OrderedDict
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple

from fastapi import Depends, HTTPException, Request, status

from app.config import config


class SecurityManager:
    """Handles pairing exchange, HMAC-signed session tokens, origin checks, and replay TTLs."""

    def __init__(self) -> None:
        self._pairing_code = config.pairing_code
        self._secret = config.token_secret.encode("utf-8")
        self._ttl_seconds = config.token_ttl_seconds
        self._seen_command_ids: OrderedDict[str, float] = OrderedDict()
        self._command_id_ttl = 120.0
        self._max_seen_ids = 2048

    @property
    def pairing_code_masked(self) -> str:
        code = self._pairing_code
        if len(code) <= 2:
            return "*" * len(code)
        return code[:1] + "*" * (len(code) - 2) + code[-1:]

    @property
    def pairing_code(self) -> str:
        return self._pairing_code

    def verify_pairing_code(self, provided: str) -> bool:
        return hmac.compare_digest(provided.strip().upper(), self._pairing_code.strip().upper())

    def issue_token(self, client_name: str = "GestureX Web Client") -> Tuple[str, str, int]:
        now = int(time.time())
        exp = now + self._ttl_seconds
        payload = {
            "sub": client_name[:64],
            "iat": now,
            "exp": exp,
            "v": 1,
        }
        payload_b64 = base64.urlsafe_b64encode(
            json.dumps(payload, separators=(",", ":")).encode("utf-8")
        ).decode("ascii").rstrip("=")
        sig = hmac.new(self._secret, payload_b64.encode("ascii"), hashlib.sha256).digest()
        sig_b64 = base64.urlsafe_b64encode(sig).decode("ascii").rstrip("=")
        token = f"{payload_b64}.{sig_b64}"
        expires_at = datetime.fromtimestamp(exp, tz=timezone.utc).isoformat()
        return token, expires_at, self._ttl_seconds

    def verify_token(self, token: Optional[str]) -> Optional[dict]:
        if not token or "." not in token:
            return None
        parts = token.split(".", 1)
        if len(parts) != 2:
            return None
        payload_b64, sig_b64 = parts
        expected_sig = hmac.new(self._secret, payload_b64.encode("ascii"), hashlib.sha256).digest()
        expected_b64 = base64.urlsafe_b64encode(expected_sig).decode("ascii").rstrip("=")
        if not hmac.compare_digest(sig_b64, expected_b64):
            return None
        try:
            padding = "=" * (-len(payload_b64) % 4)
            data = json.loads(base64.urlsafe_b64decode(payload_b64 + padding).decode("utf-8"))
        except Exception:
            return None
        if not isinstance(data, dict) or int(data.get("exp", 0)) < int(time.time()):
            return None
        return data

    def is_origin_allowed(self, origin: Optional[str]) -> bool:
        if not origin:
            # Allow non-browser local clients (e.g., pytest/curl without Origin header)
            return True
        normalized = origin.rstrip("/")
        return any(normalized == allowed.rstrip("/") for allowed in config.allowed_origins)

    def check_and_record_command_id(self, command_id: Optional[str]) -> bool:
        """Returns True if command_id is fresh (accepted), False if it is a replay/duplicate."""
        if not command_id:
            return True
        now = time.monotonic()
        # Prune expired IDs
        expired = [cid for cid, ts in self._seen_command_ids.items() if now - ts > self._command_id_ttl]
        for cid in expired:
            self._seen_command_ids.pop(cid, None)
        if command_id in self._seen_command_ids:
            return False
        self._seen_command_ids[command_id] = now
        while len(self._seen_command_ids) > self._max_seen_ids:
            self._seen_command_ids.popitem(last=False)
        return True

    def reset_for_tests(self, pairing_code: Optional[str] = None) -> None:
        if pairing_code:
            self._pairing_code = pairing_code
        self._seen_command_ids.clear()


security_manager = SecurityManager()


def extract_bearer_token(request: Request, allow_query: bool = False) -> Optional[str]:
    auth = request.headers.get("Authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    if allow_query:
        token_param = request.query_params.get("token")
        if token_param:
            return token_param.strip()
    return None


def require_auth(request: Request) -> dict:
    token = extract_bearer_token(request, allow_query=False)
    payload = security_manager.verify_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Pair this client with the local engine first.",
        )
    return payload


def require_stream_auth(request: Request) -> dict:
    """Allows query-param token strictly for browser <img> MJPEG camera streams."""
    token = extract_bearer_token(request, allow_query=True)
    payload = security_manager.verify_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Valid pairing token required for camera stream.",
        )
    return payload
