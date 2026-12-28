"""Launch script for the GestureX AI local Python backend."""

from __future__ import annotations

import uvicorn

from app.config import config


if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host=config.host,
        port=config.port,
        reload=False,
        log_level=config.log_level.lower(),
    )
