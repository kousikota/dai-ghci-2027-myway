"""Shared FastAPI dependencies: settings, database session and the signed-in user."""

from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.auth.sessions import COOKIE_NAME, resolve_session
from app.config import Settings
from app.providers.base import Providers
from app.storage.models import Student, Teacher


def get_app_settings(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


def get_db(request: Request) -> Iterator[Session]:
    with request.app.state.sessionmaker() as db:
        yield db


def get_providers(request: Request) -> Providers:
    providers: Providers = request.app.state.providers
    return providers


AppSettings = Annotated[Settings, Depends(get_app_settings)]
DbSession = Annotated[Session, Depends(get_db)]
AppProviders = Annotated[Providers, Depends(get_providers)]


def get_current_user(request: Request, db: DbSession) -> Teacher | Student:
    token = request.cookies.get(COOKIE_NAME)
    user = resolve_session(db, token) if token else None
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Please sign in.")
    return user


def require_teacher(user: Annotated[Teacher | Student, Depends(get_current_user)]) -> Teacher:
    if not isinstance(user, Teacher):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This page is for teachers only.")
    return user


def require_student(user: Annotated[Teacher | Student, Depends(get_current_user)]) -> Student:
    if not isinstance(user, Student):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This page is for students only.")
    return user


CurrentUserDep = Annotated[Teacher | Student, Depends(get_current_user)]
CurrentTeacher = Annotated[Teacher, Depends(require_teacher)]
CurrentStudent = Annotated[Student, Depends(require_student)]
