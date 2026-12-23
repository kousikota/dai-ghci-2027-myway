from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.sessions import COOKIE_NAME
from app.services.accounts import create_class, create_student, create_teacher
from app.storage.db import utcnow
from app.storage.models import AuthSession, SchoolClass, Student, Teacher


def sign_in_teacher(client: TestClient, password: str = "teacher-pass") -> None:
    response = client.post(
        "/api/auth/teacher/login", json={"email": "asha@school.test", "password": password}
    )
    assert response.status_code == 200, response.text


def sign_in_student(client: TestClient, username: str = "4A24", password: str = "kite17") -> None:
    response = client.post(
        "/api/auth/student/login", json={"username": username, "password": password}
    )
    assert response.status_code == 200, response.text


# --- signing in -----------------------------------------------------------------------------


def test_teacher_sign_in_sets_a_secure_session_cookie(client: TestClient, teacher: Teacher) -> None:
    response = client.post(
        "/api/auth/teacher/login", json={"email": "Asha@School.test", "password": "teacher-pass"}
    )

    assert response.status_code == 200
    assert response.json() == {
        "role": "teacher",
        "id": teacher.id,
        "email": "asha@school.test",
        "display_name": "Asha (test)",
    }
    cookie = response.headers["set-cookie"].lower()
    assert COOKIE_NAME in cookie
    assert "httponly" in cookie
    assert "samesite=lax" in cookie
    assert "max-age=604800" in cookie  # 7 days


def test_session_token_is_stored_only_as_a_hash(
    client: TestClient, db: Session, teacher: Teacher
) -> None:
    sign_in_teacher(client)
    token = client.cookies[COOKIE_NAME]

    stored = db.scalars(select(AuthSession.token_hash)).all()
    assert len(stored) == 1
    assert stored[0] != token


def test_wrong_password_and_unknown_email_get_the_same_answer(
    client: TestClient, teacher: Teacher
) -> None:
    wrong = client.post(
        "/api/auth/teacher/login", json={"email": "asha@school.test", "password": "nope-nope"}
    )
    unknown = client.post(
        "/api/auth/teacher/login", json={"email": "who@school.test", "password": "nope-nope"}
    )

    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json() == {"detail": "Email or password is incorrect."}
    assert COOKIE_NAME not in client.cookies


def test_student_signs_in_with_lowercase_username(client: TestClient, student: Student) -> None:
    response = client.post(
        "/api/auth/student/login", json={"username": "4a24", "password": "kite17"}
    )

    assert response.status_code == 200
    assert response.json() == {
        "role": "student",
        "id": student.id,
        "username": "4A24",
        "grade": 4,
        "section": "A",
    }


def test_student_response_never_includes_a_name(
    client: TestClient, db: Session, class_4a: SchoolClass
) -> None:
    create_student(db, class_4a, 5, "lotus11", display_name="Meena (test)", name_consent=True)

    sign_in_student(client, "4A5", "lotus11")

    assert "Meena" not in client.get("/api/auth/me").text


def test_student_wrong_password(client: TestClient, student: Student) -> None:
    response = client.post(
        "/api/auth/student/login", json={"username": "4A24", "password": "kite18"}
    )
    assert response.status_code == 401
    assert response.json() == {"detail": "Username or password is incorrect."}


def test_invalid_body_is_rejected(client: TestClient) -> None:
    response = client.post("/api/auth/student/login", json={"username": "4A24"})
    assert response.status_code == 422


# --- the signed-in user ---------------------------------------------------------------------


def test_me_requires_sign_in(client: TestClient) -> None:
    assert client.get("/api/auth/me").status_code == 401


def test_me_returns_the_signed_in_teacher(client: TestClient, teacher: Teacher) -> None:
    sign_in_teacher(client)

    response = client.get("/api/auth/me")

    assert response.status_code == 200
    assert response.json()["role"] == "teacher"


def test_sign_out_ends_the_session(client: TestClient, db: Session, teacher: Teacher) -> None:
    sign_in_teacher(client)
    token = client.cookies[COOKIE_NAME]

    assert client.post("/api/auth/logout").status_code == 204

    assert db.scalars(select(AuthSession)).all() == []
    client.cookies.set(COOKIE_NAME, token)  # replaying the old cookie must not work
    assert client.get("/api/auth/me").status_code == 401


def test_expired_session_is_rejected_and_removed(
    client: TestClient, db: Session, teacher: Teacher
) -> None:
    sign_in_teacher(client)
    session = db.scalars(select(AuthSession)).one()
    session.expires_at = utcnow() - timedelta(minutes=1)
    db.commit()

    assert client.get("/api/auth/me").status_code == 401
    assert db.scalars(select(AuthSession)).all() == []


def test_session_of_a_deleted_student_is_rejected(
    client: TestClient, db: Session, student: Student
) -> None:
    sign_in_student(client)
    db.delete(student)
    db.commit()

    assert client.get("/api/auth/me").status_code == 401


def test_forged_cookie_is_rejected(client: TestClient) -> None:
    client.cookies.set(COOKIE_NAME, "made-up-token")
    assert client.get("/api/auth/me").status_code == 401


# --- access by role -------------------------------------------------------------------------


def test_student_cannot_use_teacher_endpoints(client: TestClient, student: Student) -> None:
    sign_in_student(client)

    response = client.get("/api/teacher/classes")

    assert response.status_code == 403
    assert response.json() == {"detail": "This page is for teachers only."}


def test_teacher_cannot_use_student_endpoints(client: TestClient, teacher: Teacher) -> None:
    sign_in_teacher(client)

    assert client.get("/api/student/class").status_code == 403


def test_signed_out_users_get_401_everywhere(client: TestClient) -> None:
    assert client.get("/api/teacher/classes").status_code == 401
    assert client.get("/api/student/class").status_code == 401


def test_teacher_sees_only_their_own_classes(
    client: TestClient, db: Session, teacher: Teacher, student: Student
) -> None:
    other = create_teacher(db, "ravi@school.test", "other-pass", "Ravi (test)")
    other_class = create_class(db, other, 6, "B")
    create_student(db, other_class, 17, "tiger31")
    sign_in_teacher(client)

    classes = client.get("/api/teacher/classes").json()

    assert [c["label"] for c in classes] == ["4A"]
    assert [s["username"] for s in classes[0]["students"]] == ["4A24"]


def test_teacher_sees_a_name_only_with_consent(
    client: TestClient, db: Session, class_4a: SchoolClass, student: Student
) -> None:
    create_student(db, class_4a, 5, "lotus11", display_name="Meena (test)", name_consent=True)
    sign_in_teacher(client)

    students = client.get("/api/teacher/classes").json()[0]["students"]

    assert {s["username"]: s["display_name"] for s in students} == {
        "4A5": "Meena (test)",
        "4A24": None,
    }


def test_student_sees_their_class(client: TestClient, student: Student) -> None:
    sign_in_student(client)

    assert client.get("/api/student/class").json() == {"grade": 4, "section": "A", "label": "4A"}
