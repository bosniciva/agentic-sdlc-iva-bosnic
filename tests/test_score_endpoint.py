import sqlite3

from pacman.score_validation import MAX_SCORE, MIN_PLAY_TIME_SECONDS


def test_leaderboard_be_001_3_s2_given_score_above_max_when_posted_then_422(
    auth_client, make_token
):
    # GIVEN
    token = make_token()
    headers = {"Authorization": f"Bearer {token}"}
    payload = {"score": MAX_SCORE + 1, "play_time_seconds": MIN_PLAY_TIME_SECONDS}

    # WHEN
    response = auth_client.post("/scores", json=payload, headers=headers)

    # THEN
    assert response.status_code == 422  # nosec B101
    detail = response.json()["detail"]
    assert "score" in detail.lower()  # nosec B101


def test_leaderboard_be_001_3_s3_given_play_time_below_min_when_posted_then_422(
    auth_client, make_token
):
    # GIVEN
    token = make_token()
    headers = {"Authorization": f"Bearer {token}"}
    payload = {"score": 0, "play_time_seconds": MIN_PLAY_TIME_SECONDS - 1}

    # WHEN
    response = auth_client.post("/scores", json=payload, headers=headers)

    # THEN
    assert response.status_code == 422  # nosec B101
    detail = response.json()["detail"]
    assert "play_time_seconds" in detail.lower()  # nosec B101


def test_leaderboard_be_001_1_s1_given_valid_payload_when_posted_then_201_with_row(
    fresh_client, make_token
):
    # GIVEN
    client, db_path = fresh_client
    token = make_token(sub="sub-123", name="Alice")
    headers = {"Authorization": f"Bearer {token}"}
    payload = {"score": 100, "play_time_seconds": 30}

    # WHEN
    response = client.post("/scores", json=payload, headers=headers)

    # THEN — status and id
    assert response.status_code == 201  # nosec B101
    body = response.json()
    assert isinstance(body["id"], int)  # nosec B101
    assert body["id"] >= 1  # nosec B101

    # THEN — exactly one row in the database
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    rows = conn.execute("SELECT * FROM scores").fetchall()
    columns = [col[0] for col in conn.execute("PRAGMA table_info(scores)").fetchall()]
    conn.close()

    assert len(rows) == 1  # nosec B101
    row = dict(rows[0])
    assert row["subject_id"] == "sub-123"  # nosec B101
    assert row["display_name"] == "Alice"  # nosec B101
    assert row["score"] == 100  # nosec B101
    assert row["play_time_seconds"] == 30  # nosec B101
    assert "email" not in columns  # nosec B101
    assert "token" not in columns  # nosec B101


# LEADERBOARD-STORY-001-S2: no token -> 401, 0 rows (API-level end-to-end)
def test_leaderboard_story_001_s2_given_no_auth_header_when_posted_then_401_zero_rows(
    fresh_client,
):
    # GIVEN
    client, db_path = fresh_client
    payload = {"score": 100, "play_time_seconds": 30}
    # no Authorization header

    # WHEN
    response = client.post("/scores", json=payload)

    # THEN — 401 with detail field
    assert response.status_code == 401  # nosec B101
    body = response.json()
    assert "detail" in body  # nosec B101

    # THEN — 0 rows written
    conn = sqlite3.connect(db_path)
    rows = conn.execute("SELECT * FROM scores").fetchall()
    conn.close()
    assert len(rows) == 0  # nosec B101


def test_leaderboard_be_001_1_s2_given_missing_field_when_posted_then_422(
    auth_client, make_token
):
    # GIVEN — play_time_seconds intentionally absent; token present so auth passes
    token = make_token()
    headers = {"Authorization": f"Bearer {token}"}
    payload = {"score": 100}

    # WHEN
    response = auth_client.post("/scores", json=payload, headers=headers)

    # THEN
    assert response.status_code == 422  # nosec B101
    detail = response.json()["detail"]
    assert isinstance(detail, list)  # nosec B101
    assert any("play_time_seconds" in str(e) for e in detail)  # nosec B101
