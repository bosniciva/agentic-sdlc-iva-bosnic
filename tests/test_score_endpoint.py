import json

from fastapi.testclient import TestClient

from pacman.app import app


def test_leaderboard_be_001_1_s1_given_valid_payload_when_posted_then_201():
    # GIVEN
    client = TestClient(app)
    headers = {"Authorization": "Bearer valid-token"}
    payload = {"score": 100, "play_time_seconds": 30}

    # WHEN
    response = client.post("/scores", json=payload, headers=headers)

    # THEN
    assert response.status_code == 201  # nosec B101
    assert json.loads(response.text) is not None  # nosec B101
