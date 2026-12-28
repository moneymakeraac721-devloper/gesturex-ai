"""Thread-safe WebSocket connection manager with event broadcasting and heartbeats."""

from __future__ import annotations

import asyncio
import threading
from typing import Any, Dict, List, Set

from fastapi import WebSocket

from app.schemas import PROTOCOL_VERSION, utc_now_iso
from app.utils.logging_utils import get_logger

logger = get_logger(__name__)


class WebSocketManager:
    """Manages authenticated /ws/gesture clients and thread-safe broadcasts from the CV loop."""

    def __init__(self) -> None:
        self._connections: Set[WebSocket] = set()
        self._lock = threading.Lock()
        self._loop: asyncio.AbstractEventLoop | None = None

    def bind_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    @property
    def connection_count(self) -> int:
        with self._lock:
            return len(self._connections)

    async def connect(self, ws: WebSocket) -> None:
        with self._lock:
            self._connections.add(ws)
        logger.info("WebSocket client connected (total=%d)", self.connection_count)

    def disconnect(self, ws: WebSocket) -> None:
        with self._lock:
            self._connections.discard(ws)
        logger.info("WebSocket client disconnected (total=%d)", self.connection_count)

    async def send_personal(self, ws: WebSocket, event_type: str, payload: Dict[str, Any]) -> None:
        message = {
            "type": event_type,
            "version": PROTOCOL_VERSION,
            "timestamp": utc_now_iso(),
            **payload,
        }
        try:
            await ws.send_json(message)
        except Exception:
            self.disconnect(ws)

    async def broadcast(self, event_type: str, payload: Dict[str, Any]) -> None:
        with self._lock:
            targets: List[WebSocket] = list(self._connections)
        if not targets:
            return
        message = {
            "type": event_type,
            "version": PROTOCOL_VERSION,
            "timestamp": utc_now_iso(),
            **payload,
        }
        stale: List[WebSocket] = []
        for ws in targets:
            try:
                await ws.send_json(message)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(ws)

    def broadcast_threadsafe(self, event_type: str, payload: Dict[str, Any]) -> None:
        loop = self._loop
        if loop is None or loop.is_closed() or self.connection_count == 0:
            return
        try:
            asyncio.run_coroutine_threadsafe(self.broadcast(event_type, payload), loop)
        except Exception:
            pass


ws_manager = WebSocketManager()
