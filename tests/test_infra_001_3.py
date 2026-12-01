"""LEADERBOARD-INFRA-001.3 — SQLite database on a Docker volume (Python slice)."""

import os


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
