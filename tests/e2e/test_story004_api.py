"""LEADERBOARD-STORY-004 — API-level e2e tests.

S1: score above MAX_SCORE rejected, reason in detail.
S2: score exactly MAX_SCORE accepted.
(The SPA display of the rejection reason is an FE concern, not covered here.)
"""

import sqlite3

from pacman.constants import MAX_SCORE

LONG_PLAY_TIME = 600


def test_leaderboard_story_004_s1_given_score_6000_when_posted_then_422_with_reason(
    fresh_client, make_token
):
    # GIVEN — player is signed in; payload has score = 6000 (above MAX_SCORE 5800)
    client, db_path = fresh_client
    token = make_token()
    headers = {"Authorization": f"Bearer {token}"}
    payload = {"score": 6000, "play_time_seconds": 120}

    # WHEN
    response = client.post("/scores", json=payload, headers=headers)

    # THEN — 422 with detail referencing score as plausibility rejection
    assert response.status_code == 422  # nosec B101
    detail = response.json()["detail"]
    assert "score" in detail.lower()  # nosec B101
    assert str(MAX_SCORE) in detail  # nosec B101

    # THEN — 0 rows written
    conn = sqlite3.connect(db_path)
    rows = conn.execute("SELECT * FROM scores").fetchall()
    conn.close()
    assert len(rows) == 0  # nosec B101


def test_leaderboard_story_004_s2_given_score_5800_when_posted_then_201_one_row(
    fresh_client, make_token
):
    # GIVEN — maximum possible game score (every pellet, power pellet, ghost eat)
    client, db_path = fresh_client
    token = make_token(sub="sub-max", name="PerfectPlayer")
    headers = {"Authorization": f"Bearer {token}"}
    payload = {"score": MAX_SCORE, "play_time_seconds": LONG_PLAY_TIME}

    # WHEN
    response = client.post("/scores", json=payload, headers=headers)

    # THEN — 201 and exactly one row containing score 5800
    assert response.status_code == 201  # nosec B101
    conn = sqlite3.connect(db_path)
    rows = conn.execute("SELECT score FROM scores").fetchall()
    conn.close()
    assert len(rows) == 1  # nosec B101
    assert rows[0][0] == MAX_SCORE  # nosec B101
