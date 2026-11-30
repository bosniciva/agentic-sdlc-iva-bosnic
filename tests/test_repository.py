import inspect
import sqlite3

from pacman.repository import Repository


def test_leaderboard_be_001_4_s2_given_save_method_when_inspected_then_no_token_param(
    tmp_path,
):
    # GIVEN
    repo = Repository(str(tmp_path / "test.db"))

    # WHEN
    params = inspect.signature(repo.save).parameters

    # THEN
    assert "token" not in params  # nosec B101
    assert "email" not in params  # nosec B101


def test_leaderboard_be_001_4_s1_given_valid_submission_when_written_then_fields_ok(
    tmp_path,
):
    # GIVEN
    db_path = str(tmp_path / "test.db")
    repo = Repository(db_path)

    # WHEN
    repo.save(
        subject_id="sub-123",
        display_name="Alice",
        score=200,
        play_time_seconds=45,
    )

    # THEN
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    rows = conn.execute("SELECT * FROM scores").fetchall()
    columns = rows[0].keys() if rows else []
    conn.close()

    assert len(rows) == 1  # nosec B101
    row = dict(rows[0])
    assert row["subject_id"] == "sub-123"  # nosec B101
    assert row["display_name"] == "Alice"  # nosec B101
    assert row["score"] == 200  # nosec B101
    assert row["play_time_seconds"] == 45  # nosec B101
    assert "email" not in columns  # nosec B101
    assert "token" not in columns  # nosec B101
