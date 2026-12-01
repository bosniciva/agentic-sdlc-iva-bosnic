"""Production entrypoint — builds the configured app (INFRA-001.4)."""

import logging
import sys

from fastapi import FastAPI

from pacman.app import app, configure_app


def create_production_app() -> FastAPI:
    """Configure the app from environment variables and return it.

    This is the object a uvicorn deployment will serve; the module-level
    app in pacman.app stays unconfigured so tests can inject their own state.
    """
    # One structured access-log line per request goes to container stdout
    # (LEADERBOARD-INFRA-001.5); uvicorn's own access log is disabled in the
    # image so exactly one line is emitted per request.
    logging.basicConfig(
        stream=sys.stdout,
        level=logging.INFO,
        format="%(message)s",
    )
    configure_app()
    return app
