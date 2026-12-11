#!/usr/bin/env python3
"""PyInstaller entry point for the OmniBridge server sidecar.

The Tauri desktop app spawns this binary with ADMIN_PASSWORD,
ADMIN_SECRET_KEY, HOST, PORT and DATABASE_PATH set in the environment.
It can also be run directly from the repo root for development:

    ADMIN_PASSWORD=... ADMIN_SECRET_KEY=... python desktop/server_launcher.py
"""
from __future__ import annotations

import multiprocessing
import os
import sys


def _guard_std_streams() -> None:
    """PyInstaller --noconsole on Windows leaves sys.stdout/stderr as None,
    which crashes uvicorn's logging setup. Redirect to a log file next to
    the database (or devnull as a last resort)."""
    if sys.stdout is not None and sys.stderr is not None:
        return
    stream = None
    db_path = os.environ.get("DATABASE_PATH", "")
    if db_path:
        try:
            log_dir = os.path.dirname(os.path.abspath(db_path))
            os.makedirs(log_dir, exist_ok=True)
            stream = open(
                os.path.join(log_dir, "omnibridge-server.log"),
                "a",
                encoding="utf-8",
                buffering=1,
            )
        except OSError:
            stream = None
    if stream is None:
        stream = open(os.devnull, "w", encoding="utf-8")
    if sys.stdout is None:
        sys.stdout = stream
    if sys.stderr is None:
        sys.stderr = stream


def main() -> None:
    _guard_std_streams()

    if getattr(sys, "frozen", False):
        # Bundled by PyInstaller: config.yaml is packed at the bundle root.
        bundle_dir = getattr(sys, "_MEIPASS", os.path.dirname(sys.executable))
        os.environ.setdefault(
            "CONFIG_FILE", os.path.join(bundle_dir, "config.yaml")
        )
    else:
        # Running from source: make the repo root importable so `app`
        # resolves when launched as `python desktop/server_launcher.py`.
        repo_root = os.path.dirname(
            os.path.dirname(os.path.abspath(__file__))
        )
        if os.path.isdir(os.path.join(repo_root, "app")):
            if repo_root not in sys.path:
                sys.path.insert(0, repo_root)

    # Make sure the database directory exists before the app starts.
    db_path = os.environ.get("DATABASE_PATH", "./data/omnibridge.db")
    db_dir = os.path.dirname(os.path.abspath(db_path))
    os.makedirs(db_dir, exist_ok=True)

    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "8000"))

    import uvicorn

    # Import the ASGI app object directly (not the "app.main:app" string):
    # uvicorn's string import cannot find the app package inside a
    # PyInstaller bundle, which made the sidecar exit immediately.
    from app.main import app as fastapi_app

    uvicorn.run(
        fastapi_app,
        host=host,
        port=port,
        log_level="info",
        reload=False,
    )


if __name__ == "__main__":
    multiprocessing.freeze_support()
    main()
