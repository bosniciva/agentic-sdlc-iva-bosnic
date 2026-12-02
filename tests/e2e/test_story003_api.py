"""LEADERBOARD-STORY-003 — API-level e2e tests.

S1 (SPA re-sign-in prompt after expired token) depends on the FE and waits
for a later sprint.  S2 (malformed Authorization header) is verified here.
"""

import logging
import sqlite3

VALID_PAYLOAD = {"score": 100, "play_time_seconds": 30}


def test_leaderboard_story_003_s2_given_malformed_header_when_posted_then_401(
    fresh_client, caplog
):
    # GIVEN — Authorization header uses Token scheme instead of Bearer
    client, db_path = fresh_client
    headers = {"Authorization": "Token abc123"}

    # WHEN
    with caplog.at_level(logging.INFO, logger="pacman.access"):
        response = client.post("/scores", json=VALID_PAYLOAD, headers=headers)

    # THEN — 401 with the specific detail string
    assert response.status_code == 401  # nosec B101
    assert response.json()["detail"] == "invalid authorization header"  # nosec B101

    # THEN — 0 rows written
    conn = sqlite3.connect(db_path)
    rows = conn.execute("SELECT * FROM scores").fetchall()
    conn.close()
    assert len(rows) == 0  # nosec B101

    # THEN — one log line with POST, /scores, 401; no token value in the log
    access_records = [r for r in caplog.records if r.name == "pacman.access"]
    assert len(access_records) == 1  # nosec B101
    log_line = access_records[0].getMessage()
    assert "POST" in log_line  # nosec B101
    assert "/scores" in log_line  # nosec B101
    assert "401" in log_line  # nosec B101
    assert "abc123" not in log_line  # nosec B101
