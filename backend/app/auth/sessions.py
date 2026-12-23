"""Server-side sign-in sessions.

The browser holds a random token in an HTTP-only cookie; the database holds only its SHA-256
hash, so a leaked database cannot be used to sign in.
"""

import hashlib
import secrets
from datetime import timedelta
from typing import Literal

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.storage.db import utcnow
from app.storage.models import AuthSession, Student, Teacher

COOKIE_NAME = "myway_session"

Role = Literal["teacher", "student"]


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def start_session(db: Session, role: Role, user_id: int, days: int) -> str:
    """Create a session and return the raw token for the cookie."""
    token = secrets.token_urlsafe(32)
    db.add(
        AuthSession(
            token_hash=_hash_token(token),
            role=role,
            user_id=user_id,
            expires_at=utcnow() + timedelta(days=days),
        )
    )
    db.commit()
    return token


def resolve_session(db: Session, token: str) -> Teacher | Student | None:
    """Return the signed-in user for a token, removing the session if it is stale."""
    session = db.scalar(select(AuthSession).where(AuthSession.token_hash == _hash_token(token)))
    if session is None:
        return None

    user: Teacher | Student | None = None
    if session.expires_at > utcnow():
        if session.role == "teacher":
            user = db.get(Teacher, session.user_id)
        else:
            user = db.get(Student, session.user_id)

    if user is None:  # expired, or the account has been deleted
        db.delete(session)
        db.commit()
    return user


def end_session(db: Session, token: str) -> None:
    db.execute(delete(AuthSession).where(AuthSession.token_hash == _hash_token(token)))
    db.commit()
