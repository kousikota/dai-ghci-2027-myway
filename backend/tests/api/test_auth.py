from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth.sessions import COOKIE_NAME
from app.services.accounts import create_class, create_student, create_teacher
from app.storage.db import utcnow
from app.storage.models import AuthSession, SchoolClass, Student, Teacher
from tests.helpers import sign_in_student, sign_in_teacher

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
        "roll_number": 24,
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
    assert classes[0]["board"] == "NCERT"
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


def test_a_teacher_adds_a_student_who_can_then_sign_in(
    client: TestClient, class_4a: SchoolClass
) -> None:
    sign_in_teacher(client)

    response = client.post(
        "/api/teacher/students",
        json={"grade": 4, "section": "a", "roll_number": 31, "password": "mango42"},
    )

    assert response.status_code == 201
    created = response.json()
    assert created["student"]["username"] == "4A31"
    assert (created["class_label"], created["class_created"]) == ("4A", False)
    assert "password" not in response.text and "mango42" not in response.text
    [only_class] = client.get("/api/teacher/classes").json()
    assert [s["username"] for s in only_class["students"]] == ["4A31"]

    client.post("/api/auth/logout")
    sign_in_student(client, "4a31", "mango42")
    me = client.get("/api/auth/me").json()
    assert (me["username"], me["roll_number"]) == ("4A31", 31)


def test_adding_a_student_to_a_new_section_makes_the_class(
    client: TestClient, class_4a: SchoolClass
) -> None:
    sign_in_teacher(client)

    response = client.post(
        "/api/teacher/students",
        json={"grade": 5, "section": "B", "roll_number": 2, "password": "kite17"},
    )

    assert response.status_code == 201
    assert response.json()["class_created"] is True
    assert sorted(c["label"] for c in client.get("/api/teacher/classes").json()) == ["4A", "5B"]


@pytest.mark.parametrize(
    ("body", "message"),
    [
        ({"grade": 4, "section": "A", "roll_number": 24, "password": "mango42"}, "roll number 24"),
        ({"grade": 4, "section": "A", "roll_number": 30, "password": "abc"}, "at least 6"),
        ({"grade": 7, "section": "A", "roll_number": 30, "password": "mango42"}, "between 3 and 6"),
        ({"grade": 4, "section": "AB", "roll_number": 30, "password": "mango42"}, "single letter"),
        ({"grade": 4, "section": "A", "roll_number": 0, "password": "mango42"}, "Roll number"),
        ({"grade": 6, "section": "B", "roll_number": 9, "password": "mango42"}, "another teacher"),
    ],
)
def test_a_student_who_cannot_be_added_gets_a_clear_message(
    client: TestClient,
    db: Session,
    student: Student,
    body: dict[str, object],
    message: str,
) -> None:
    other = create_teacher(db, "ravi@school.test", "other-pass", "Ravi (test)")
    create_class(db, other, 6, "B")
    sign_in_teacher(client)
    before = db.scalar(select(func.count()).select_from(Student))

    response = client.post("/api/teacher/students", json=body)

    assert response.status_code == 422
    assert message in response.json()["detail"]
    assert db.scalar(select(func.count()).select_from(Student)) == before


def test_only_a_teacher_can_add_a_student(client: TestClient, student: Student) -> None:
    body = {"grade": 4, "section": "A", "roll_number": 30, "password": "mango42"}
    assert client.post("/api/teacher/students", json=body).status_code == 401

    sign_in_student(client)
    assert client.post("/api/teacher/students", json=body).status_code == 403


# --- passwords ------------------------------------------------------------------------------


def test_a_teacher_changes_their_own_password(client: TestClient, teacher: Teacher) -> None:
    sign_in_teacher(client)

    response = client.post(
        "/api/auth/password",
        json={"current_password": "teacher-pass", "new_password": "new-teacher-pass"},
    )

    assert response.status_code == 204
    assert client.get("/api/auth/me").status_code == 200  # still signed in
    client.post("/api/auth/logout")
    old = client.post(
        "/api/auth/teacher/login", json={"email": "asha@school.test", "password": "teacher-pass"}
    )
    assert old.status_code == 401
    sign_in_teacher(client, password="new-teacher-pass")


def test_a_student_changes_their_own_password(client: TestClient, student: Student) -> None:
    sign_in_student(client)

    response = client.post(
        "/api/auth/password", json={"current_password": "kite17", "new_password": "comet26"}
    )

    assert response.status_code == 204
    client.post("/api/auth/logout")
    sign_in_student(client, password="comet26")


@pytest.mark.parametrize(
    ("current", "new", "message"),
    [
        ("wrong-pass", "comet26", "current password is not right"),
        ("kite17", "abc", "at least 6"),
        ("kite17", "kite17", "same as the current"),
    ],
)
def test_a_password_change_that_is_refused_changes_nothing(
    client: TestClient, student: Student, current: str, new: str, message: str
) -> None:
    sign_in_student(client)

    response = client.post(
        "/api/auth/password", json={"current_password": current, "new_password": new}
    )

    assert response.status_code == 422
    assert message in response.json()["detail"]
    client.post("/api/auth/logout")
    sign_in_student(client)  # the old password still works


def test_changing_a_password_needs_a_sign_in(client: TestClient) -> None:
    body = {"current_password": "kite17", "new_password": "comet26"}
    assert client.post("/api/auth/password", json=body).status_code == 401


def test_a_teacher_gives_their_student_a_new_password(client: TestClient, student: Student) -> None:
    sign_in_teacher(client)

    response = client.put(
        f"/api/teacher/students/{student.id}/password", json={"password": "river58"}
    )

    assert response.status_code == 204
    client.post("/api/auth/logout")
    old = client.post("/api/auth/student/login", json={"username": "4A24", "password": "kite17"})
    assert old.status_code == 401
    sign_in_student(client, password="river58")


def test_a_teacher_cannot_change_the_password_of_another_teachers_student(
    client: TestClient, db: Session, teacher: Teacher
) -> None:
    other = create_teacher(db, "ravi@school.test", "other-pass", "Ravi (test)")
    theirs = create_student(db, create_class(db, other, 6, "B"), 17, "tiger31")
    sign_in_teacher(client)

    response = client.put(
        f"/api/teacher/students/{theirs.id}/password", json={"password": "river58"}
    )

    assert response.status_code == 404
    assert (
        client.put("/api/teacher/students/999/password", json={"password": "river58"}).status_code
        == 404
    )
    client.post("/api/auth/logout")
    sign_in_student(client, "6B17", "tiger31")


def test_a_new_password_for_a_student_must_be_long_enough(
    client: TestClient, student: Student
) -> None:
    sign_in_teacher(client)

    response = client.put(f"/api/teacher/students/{student.id}/password", json={"password": "abc"})

    assert response.status_code == 422
    assert "at least 6" in response.json()["detail"]


def test_a_student_cannot_change_another_students_password(
    client: TestClient, student: Student
) -> None:
    sign_in_student(client)

    response = client.put(
        f"/api/teacher/students/{student.id}/password", json={"password": "river58"}
    )

    assert response.status_code == 403
