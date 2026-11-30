import json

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


def test_leaderboard_be_001_1_s1_given_valid_payload_when_posted_then_201(
    auth_client, make_token
):
    # GIVEN
    token = make_token()
    headers = {"Authorization": f"Bearer {token}"}
    payload = {"score": 100, "play_time_seconds": 30}

    # WHEN
    response = auth_client.post("/scores", json=payload, headers=headers)

    # THEN
    assert response.status_code == 201  # nosec B101
    assert json.loads(response.text) is not None  # nosec B101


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
