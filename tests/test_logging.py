"""Tests for LEADERBOARD-INFRA-001.5: request logging."""

import logging
import re


def test_leaderboard_infra_001_5_s1_given_valid_post_when_sent_then_one_line_logged(
    fresh_client, make_token, caplog
):
    # GIVEN
    client, db_path = fresh_client
    token = make_token(sub="sub-log", name="Logger")
    headers = {"Authorization": f"Bearer {token}"}
    payload = {"score": 100, "play_time_seconds": 30}

    # WHEN
    with caplog.at_level(logging.INFO, logger="pacman.access"):
        response = client.post("/scores", json=payload, headers=headers)

    # THEN — status is 201
    assert response.status_code == 201  # nosec B101

    # THEN — exactly one log record from the access logger
    access_records = [r for r in caplog.records if r.name == "pacman.access"]
    assert len(access_records) == 1  # nosec B101

    log_line = access_records[0].getMessage()

    # THEN — log line contains method, path, status, and a numeric duration
    assert "POST" in log_line  # nosec B101
    assert "/scores" in log_line  # nosec B101
    assert "201" in log_line  # nosec B101
    # THEN — duration in ms must be a number present in the line
    assert re.search(r"\d+ms", log_line)  # nosec B101

    # THEN — token and request body are NOT in the log line
    assert token not in log_line  # nosec B101
    assert "sub-log" not in log_line  # nosec B101


def test_leaderboard_infra_001_5_s2_given_rejected_post_when_sent_then_no_token_in_log(
    fresh_client, make_token, caplog
):
    # GIVEN — a token IS sent but is expired, so it is rejected with 401
    client, db_path = fresh_client
    token = make_token(sub="sub-log2", name="Nologger", exp_offset=-1)
    headers = {"Authorization": f"Bearer {token}"}
    payload = {"score": 100, "play_time_seconds": 30}

    # WHEN
    with caplog.at_level(logging.INFO, logger="pacman.access"):
        response = client.post("/scores", json=payload, headers=headers)

    # THEN — status is 401
    assert response.status_code == 401  # nosec B101

    # THEN — exactly one log record
    access_records = [r for r in caplog.records if r.name == "pacman.access"]
    assert len(access_records) == 1  # nosec B101

    log_line = access_records[0].getMessage()

    # THEN — log line contains method, path, status 401, and duration
    assert "POST" in log_line  # nosec B101
    assert "/scores" in log_line  # nosec B101
    assert "401" in log_line  # nosec B101
    assert re.search(r"\d+ms", log_line)  # nosec B101

    # THEN — token value is NOT in the log even though a token was sent
    assert token not in log_line  # nosec B101
