"""Sign-in and sign-out.

Sessions live in an HTTP-only, SameSite=Lax cookie. State-changing endpoints accept JSON bodies
only, which a cross-site form cannot send without a CORS preflight, so no separate CSRF token
is needed while the API is same-origin.
"""

from fastapi import APIRouter, HTTPException, Request, Response, status

from app.api.deps import AppSettings, CurrentUserDep, DbSession
from app.auth.sessions import COOKIE_NAME, Role, end_session, start_session
from app.schemas.accounts import (
    CurrentUser,
    PasswordChange,
    StudentLoginRequest,
    StudentOut,
    TeacherLoginRequest,
    TeacherOut,
)
from app.services.accounts import (
    AccountError,
    authenticate_student,
    authenticate_teacher,
    change_password,
)
from app.storage.models import Student, Teacher

router = APIRouter(prefix="/auth", tags=["auth"])


def to_current_user(user: Teacher | Student) -> TeacherOut | StudentOut:
    if isinstance(user, Teacher):
        return TeacherOut(id=user.id, email=user.email, display_name=user.display_name)
    return StudentOut(
        id=user.id,
        username=user.username,
        grade=user.school_class.grade,
        section=user.school_class.section,
        roll_number=user.roll_number,
    )


def _sign_in(
    response: Response, db: DbSession, settings: AppSettings, role: Role, user_id: int
) -> None:
    token = start_session(db, role, user_id, settings.session_days)
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=settings.session_days * 24 * 60 * 60,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
    )


@router.post("/teacher/login")
def teacher_login(
    body: TeacherLoginRequest, response: Response, db: DbSession, settings: AppSettings
) -> CurrentUser:
    teacher = authenticate_teacher(db, body.email, body.password)
    if teacher is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email or password is incorrect.")
    _sign_in(response, db, settings, "teacher", teacher.id)
    return to_current_user(teacher)


@router.post("/student/login")
def student_login(
    body: StudentLoginRequest, response: Response, db: DbSession, settings: AppSettings
) -> CurrentUser:
    student = authenticate_student(db, body.username, body.password)
    if student is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Username or password is incorrect.")
    _sign_in(response, db, settings, "student", student.id)
    return to_current_user(student)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, response: Response, db: DbSession, settings: AppSettings) -> None:
    token = request.cookies.get(COOKIE_NAME)
    if token:
        end_session(db, token)
    response.delete_cookie(
        COOKIE_NAME, path="/", httponly=True, secure=settings.cookie_secure, samesite="lax"
    )


@router.get("/me")
def read_me(user: CurrentUserDep) -> CurrentUser:
    return to_current_user(user)


@router.post("/password", status_code=status.HTTP_204_NO_CONTENT)
def change_my_password(body: PasswordChange, user: CurrentUserDep, db: DbSession) -> None:
    """The signed-in teacher or student changes their own password. They stay signed in."""
    try:
        change_password(db, user, body.current_password, body.new_password)
    except AccountError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from error
