"""LEADERBOARD-STORY-001-S1 — submit a valid score at the API level.

The played-game precondition (GAMEPLAY-STORY-005) is out of scope here: a
valid payload is posted directly, as the BE/FE sub-story independence note
allows. This test verifies the full API-side chain: 201 response, one stored
row with only subject ID, display name, score and play time, and exactly one
access-log line with method, path, status and duration — and neither the ID
token nor the request body in the log.
"""

import logging
import re
import sqlite3


def test_leaderboard_story_001_s1_given_signed_in_when_posted_then_row_and_log_line(
    fresh_client, make_token, caplog
):
    # GIVEN — the API is running (fresh_client) and the player has a valid
    # ID token with a Google subject ID and display name
    client, db_path = fresh_client
    token = make_token(sub="sub-s1", name="Alice")
    headers = {"Authorization": f"Bearer {token}"}
    payload = {"score": 100, "play_time_seconds": 30}

    # WHEN — the final score, play time, and ID token are POSTed
    with caplog.at_level(logging.INFO, logger="pacman.access"):
        response = client.post("/scores", json=payload, headers=headers)

    # THEN — HTTP 201
    assert response.status_code == 201  # nosec B101
    assert isinstance(response.json()["id"], int)  # nosec B101

    # THEN — exactly one new row with subject ID, display name, score, play time
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    rows = conn.execute("SELECT * FROM scores").fetchall()
    columns = [col[0] for col in conn.execute("PRAGMA table_info(scores)")]
    conn.close()
    assert len(rows) == 1  # nosec B101
    row = dict(rows[0])
    assert row["subject_id"] == "sub-s1"  # nosec B101
    assert row["display_name"] == "Alice"  # nosec B101
    assert row["score"] == 100  # nosec B101
    assert row["play_time_seconds"] == 30  # nosec B101

    # THEN — no email and no token: not as a column, not as a value
    assert "email" not in columns  # nosec B101
    assert "token" not in columns  # nosec B101
    all_values = [str(v) for v in row.values()]
    assert token not in all_values  # nosec B101
    assert not any("@" in v for v in all_values)  # nosec B101

    # THEN — exactly one access-log line with method, path, status, duration
    access_records = [r for r in caplog.records if r.name == "pacman.access"]
    assert len(access_records) == 1  # nosec B101
    log_line = access_records[0].getMessage()
    assert "POST" in log_line  # nosec B101
    assert "/scores" in log_line  # nosec B101
    assert "201" in log_line  # nosec B101
    assert re.search(r"\d+ms", log_line)  # nosec B101

    # THEN — the log contains neither the ID token nor the request body
    assert token not in log_line  # nosec B101
    assert "play_time_seconds" not in log_line  # nosec B101
    assert '"score"' not in log_line  # nosec B101
    assert str(payload) not in log_line  # nosec B101
