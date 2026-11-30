from fastapi.testclient import TestClient

from pacman.app import app

VALID_PAYLOAD = {"score": 100, "play_time_seconds": 30}


def test_leaderboard_be_001_2_s1_given_valid_token_when_posted_then_201(
    auth_client, make_token
):
    # GIVEN
    token = make_token()
    headers = {"Authorization": f"Bearer {token}"}

    # WHEN
    response = auth_client.post("/scores", json=VALID_PAYLOAD, headers=headers)

    # THEN
    assert response.status_code == 201  # nosec B101


def test_leaderboard_be_001_2_s2_given_no_token_when_posted_then_401():
    # GIVEN
    client = TestClient(app)

    # WHEN — no Authorization header
    response = client.post("/scores", json=VALID_PAYLOAD)

    # THEN
    assert response.status_code == 401  # nosec B101
    assert "detail" in response.json()  # nosec B101


def test_leaderboard_be_001_2_s3_given_expired_token_when_posted_then_401(
    auth_client, make_token
):
    # GIVEN — token expired 1 second ago
    token = make_token(exp_offset=-1)
    headers = {"Authorization": f"Bearer {token}"}

    # WHEN
    response = auth_client.post("/scores", json=VALID_PAYLOAD, headers=headers)

    # THEN
    assert response.status_code == 401  # nosec B101


def test_leaderboard_be_001_2_s4_given_wrong_audience_when_posted_then_401(
    auth_client, make_token
):
    # GIVEN — token issued for a different audience
    token = make_token(aud="wrong-client-id")
    headers = {"Authorization": f"Bearer {token}"}

    # WHEN
    response = auth_client.post("/scores", json=VALID_PAYLOAD, headers=headers)

    # THEN
    assert response.status_code == 401  # nosec B101
