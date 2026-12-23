from app.auth.passwords import hash_password, verify_password


def test_hash_is_not_the_password_and_verifies() -> None:
    hashed = hash_password("mango42")

    assert "mango42" not in hashed
    assert hashed.startswith("$argon2")
    assert verify_password(hashed, "mango42")


def test_wrong_password_fails() -> None:
    assert not verify_password(hash_password("mango42"), "mango43")


def test_missing_or_corrupt_hash_fails() -> None:
    assert not verify_password(None, "anything")
    assert not verify_password(None, "not-a-real-password")  # the internal dummy password
    assert not verify_password("not-a-hash", "mango42")
