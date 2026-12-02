"""Score validation boundary tests (LEADERBOARD-BE-004.1).

Closes GAP-001: replaces the 100_000 placeholder with MAX_SCORE = 5800.
Derivation: 240 pellets x 10 + 4 power pellets x 50 + 4 windows x 4 ghosts x 200
           = 2400 + 200 + 3200 = 5800.
"""

import sqlite3

from pacman.constants import MAX_SCORE, MIN_PLAY_TIME_SECONDS

VALID_PAYLOAD_MAX = {"score": MAX_SCORE, "play_time_seconds": 600}


def test_leaderboard_be_004_1_s5_constants_are_pinned():
    # GIVEN / WHEN — import the constants module

    # THEN — values match the architecture decision
    assert MAX_SCORE == 5800  # nosec B101
    assert MIN_PLAY_TIME_SECONDS == 30  # nosec B101


def test_leaderboard_be_004_1_s1_given_score_at_max_when_validated_then_passes(
    fresh_client, make_token
):
    # GIVEN — payload with score exactly MAX_SCORE = 5800 and long play time
    client, db_path = fresh_client
    token = make_token()
    headers = {"Authorization": f"Bearer {token}"}

    # WHEN
    response = client.post("/scores", json=VALID_PAYLOAD_MAX, headers=headers)

    # THEN — accepted; one row stored with score 5800
    assert response.status_code == 201  # nosec B101
    conn = sqlite3.connect(db_path)
    rows = conn.execute("SELECT score FROM scores").fetchall()
    conn.close()
    assert len(rows) == 1  # nosec B101
    assert rows[0][0] == MAX_SCORE  # nosec B101


def test_leaderboard_be_004_1_s2_given_score_above_max_when_posted_then_422(
    fresh_client, make_token
):
    # GIVEN — score is one above the ceiling (5801)
    client, db_path = fresh_client
    token = make_token()
    headers = {"Authorization": f"Bearer {token}"}
    payload = {"score": MAX_SCORE + 1, "play_time_seconds": 600}

    # WHEN
    response = client.post("/scores", json=payload, headers=headers)

    # THEN — 422 with detail referencing score as plausibility rejection
    assert response.status_code == 422  # nosec B101
    detail = response.json()["detail"]
    assert "score" in detail.lower()  # nosec B101
    assert str(MAX_SCORE) in detail  # nosec B101 — bound is named in the message

    # THEN — 0 rows written
    conn = sqlite3.connect(db_path)
    rows = conn.execute("SELECT * FROM scores").fetchall()
    conn.close()
    assert len(rows) == 0  # nosec B101


def test_leaderboard_be_004_1_s3_given_negative_score_when_posted_then_422(
    fresh_client, make_token
):
    # GIVEN — negative score is implausible
    client, db_path = fresh_client
    token = make_token()
    headers = {"Authorization": f"Bearer {token}"}
    payload = {"score": -10, "play_time_seconds": 60}

    # WHEN
    response = client.post("/scores", json=payload, headers=headers)

    # THEN — 422, detail references score with bounds 0..5800
    assert response.status_code == 422  # nosec B101
    detail = response.json()["detail"]
    assert "score" in detail.lower()  # nosec B101
    assert "0" in detail  # nosec B101 — lower bound mentioned

    # THEN — 0 rows written
    conn = sqlite3.connect(db_path)
    rows = conn.execute("SELECT * FROM scores").fetchall()
    conn.close()
    assert len(rows) == 0  # nosec B101


def test_leaderboard_be_004_1_s4_play_time_30_accepted_29_rejected(
    fresh_client, make_token
):
    # GIVEN — two payloads: play_time_seconds=30 (accepted) and 29 (rejected)
    client, db_path = fresh_client
    token = make_token()
    headers = {"Authorization": f"Bearer {token}"}

    # WHEN — 30 seconds (at the minimum)
    response_ok = client.post(
        "/scores", json={"score": 500, "play_time_seconds": 30}, headers=headers
    )

    # THEN — accepted, one row
    assert response_ok.status_code == 201  # nosec B101
    conn = sqlite3.connect(db_path)
    assert conn.execute("SELECT COUNT(*) FROM scores").fetchone()[0] == 1  # nosec B101
    conn.close()

    # WHEN — 29 seconds (below the minimum)
    response_bad = client.post(
        "/scores", json={"score": 500, "play_time_seconds": 29}, headers=headers
    )

    # THEN — 422, detail references play_time_seconds, still only 1 row
    assert response_bad.status_code == 422  # nosec B101
    detail = response_bad.json()["detail"]
    assert "play_time_seconds" in detail.lower()  # nosec B101
    conn = sqlite3.connect(db_path)
    assert conn.execute("SELECT COUNT(*) FROM scores").fetchone()[0] == 1  # nosec B101
    conn.close()
