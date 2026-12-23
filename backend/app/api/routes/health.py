from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

from app import __version__
from app.config import get_settings

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    status: Literal["ok"]
    version: str
    environment: str


@router.get("/health")
def read_health() -> HealthResponse:
    return HealthResponse(status="ok", version=__version__, environment=get_settings().environment)
