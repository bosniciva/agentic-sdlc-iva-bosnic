"""LEADERBOARD-INFRA-001.3 — SQLite database on a Docker volume (Python slice)."""

import os
import sqlite3


def test_leaderboard_infra_001_3_s2_given_pytest_suite_running_when_repository_built_then_temp_db_not_volume(  # noqa: E501
    fresh_client,
):
    # GIVEN
    client, db_path = fresh_client  # noqa: F841

    # WHEN
    repository = client.app.state.repository

    # THEN
    assert repository is not None  # nosec B101
    assert not repository.db_path.startswith("/data")  # nosec B101
    assert os.path.isfile(repository.db_path)  # nosec B101


def test_leaderboard_infra_001_3_s1_given_score_saved_when_second_repository_opened_then_row_persists(  # noqa: E501
    tmp_path,
):
    # GIVEN
    from pacman.repository import Repository

    db_path = str(tmp_path / "restart.db")
    first = Repository(db_path)
    first.save(
        subject_id="sub-123",
        display_name="Alice",
        score=200,
        play_time_seconds=45,
    )

    # WHEN
    second = Repository(db_path)

    # THEN
    with sqlite3.connect(second.db_path) as conn:
        rows = conn.execute(
            "SELECT subject_id, display_name, score, play_time_seconds " "FROM scores"
        ).fetchall()
    assert rows == [("sub-123", "Alice", 200, 45)]  # nosec B101
