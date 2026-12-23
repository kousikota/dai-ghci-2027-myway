"""FastAPI application factory.

All routes live under /api. In development the frontend's Vite server proxies /api to this
app, so the browser sees a single origin and no CORS setup is needed.
"""

from fastapi import FastAPI

from app import __version__
from app.api.routes import health
from app.config import get_settings


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title=f"{settings.app_name} API", version=__version__)
    app.include_router(health.router, prefix="/api")
    return app


app = create_app()
