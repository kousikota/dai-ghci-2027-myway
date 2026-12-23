"""FastAPI application factory.

All routes live under /api. In development the frontend's Vite server proxies /api to this
app, so the browser sees a single origin and no CORS setup is needed.
"""

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse

from app import __version__
from app.api.routes import auth, health, lessons, student, teacher
from app.config import Settings, get_settings
from app.providers import make_providers
from app.services.lessons import Conflict, Invalid, LessonError, NotFound
from app.storage.db import create_tables, make_engine, make_sessionmaker

ERROR_STATUS: dict[type[LessonError], int] = {
    NotFound: status.HTTP_404_NOT_FOUND,
    Conflict: status.HTTP_409_CONFLICT,
    Invalid: status.HTTP_422_UNPROCESSABLE_CONTENT,
}


async def _lesson_error(_request: Request, error: Exception) -> JSONResponse:
    assert isinstance(error, LessonError)
    code = ERROR_STATUS.get(type(error), status.HTTP_400_BAD_REQUEST)
    return JSONResponse({"detail": error.message}, status_code=code)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(title=f"{settings.app_name} API", version=__version__)

    engine = make_engine(settings.database_url)
    create_tables(engine)
    app.state.settings = settings
    app.state.engine = engine
    app.state.sessionmaker = make_sessionmaker(engine)
    app.state.providers = make_providers(settings)

    app.add_exception_handler(LessonError, _lesson_error)
    for module in (health, auth, teacher, lessons, student):
        app.include_router(module.router, prefix="/api")
    return app


# No module-level `app`: importing this module must not open the real database (tests import
# it). Run with `uvicorn --factory app.main:create_app`.
