"""FastAPI application factory.

All routes live under /api. In development the frontend's Vite server proxies /api to this
app, so the browser sees a single origin and no CORS setup is needed.
"""

from fastapi import FastAPI

from app import __version__
from app.api.routes import auth, health, student, teacher
from app.config import Settings, get_settings
from app.storage.db import create_tables, make_engine, make_sessionmaker


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(title=f"{settings.app_name} API", version=__version__)

    engine = make_engine(settings.database_url)
    create_tables(engine)
    app.state.settings = settings
    app.state.engine = engine
    app.state.sessionmaker = make_sessionmaker(engine)

    for module in (health, auth, teacher, student):
        app.include_router(module.router, prefix="/api")
    return app


# No module-level `app`: importing this module must not open the real database (tests import
# it). Run with `uvicorn --factory app.main:create_app`.
