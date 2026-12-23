from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

from app import __version__
from app.api.deps import AppSettings

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    status: Literal["ok"]
    version: str
    environment: str


@router.get("/health")
def read_health(settings: AppSettings) -> HealthResponse:
    return HealthResponse(status="ok", version=__version__, environment=settings.environment)
