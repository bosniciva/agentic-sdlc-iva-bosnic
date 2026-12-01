"""Production entrypoint — builds the configured app (INFRA-001.4)."""

from fastapi import FastAPI

from pacman.app import app, configure_app


def create_production_app() -> FastAPI:
    """Configure the app from environment variables and return it.

    This is the object a uvicorn deployment will serve; the module-level
    app in pacman.app stays unconfigured so tests can inject their own state.
    """
    configure_app()
    return app
