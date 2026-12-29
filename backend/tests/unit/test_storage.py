from pathlib import Path

from sqlalchemy import inspect, text

from app.storage.db import create_tables, make_engine


def test_an_older_database_gains_the_class_board(tmp_path: Path) -> None:
    engine = make_engine(f"sqlite:///{tmp_path / 'old.db'}")
    with engine.begin() as connection:
        connection.execute(
            text(
                "CREATE TABLE classes (id INTEGER PRIMARY KEY, teacher_id INTEGER, grade INTEGER,"
                " section VARCHAR(1), created_at DATETIME)"
            )
        )
        connection.execute(text("INSERT INTO classes (id, grade, section) VALUES (1, 4, 'A')"))

    create_tables(engine)
    create_tables(engine)  # a second start-up changes nothing

    assert "board" in {c["name"] for c in inspect(engine).get_columns("classes")}
    with engine.connect() as connection:
        assert connection.execute(text("SELECT board FROM classes")).scalar_one() == "NCERT"
    engine.dispose()


def test_an_older_database_gains_the_lesson_part(tmp_path: Path) -> None:
    engine = make_engine(f"sqlite:///{tmp_path / 'old.db'}")
    with engine.begin() as connection:
        connection.execute(
            text(
                "CREATE TABLE lessons (id INTEGER PRIMARY KEY, chapter_id VARCHAR(40), title TEXT)"
            )
        )
        connection.execute(text("INSERT INTO lessons (id, title) VALUES (1, 'Equal Groups')"))

    create_tables(engine)
    create_tables(engine)

    with engine.connect() as connection:
        assert connection.execute(text("SELECT chapter_part FROM lessons")).scalar_one() == 1
    engine.dispose()


def test_an_older_database_gains_the_feeling_on_an_exit_ticket(tmp_path: Path) -> None:
    engine = make_engine(f"sqlite:///{tmp_path / 'old.db'}")
    with engine.begin() as connection:
        connection.execute(
            text("CREATE TABLE exit_ticket_answers (id INTEGER PRIMARY KEY, slip VARCHAR(1))")
        )
        connection.execute(text("INSERT INTO exit_ticket_answers (id, slip) VALUES (1, 'a')"))

    create_tables(engine)
    create_tables(engine)

    with engine.connect() as connection:
        assert connection.execute(text("SELECT feeling FROM exit_ticket_answers")).scalar() is None
    engine.dispose()
