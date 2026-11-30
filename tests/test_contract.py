from fastapi.testclient import TestClient

from pacman.app import app


def test_leaderboard_be_001_5_s1_given_app_when_openapi_fetched_then_shape_matches():
    # GIVEN
    client = TestClient(app)

    # WHEN
    response = client.get("/openapi.json")
    schema = response.json()

    # THEN
    assert response.status_code == 200  # nosec B101

    # Request body shape: score (integer) and play_time_seconds (number)
    request_props = schema["components"]["schemas"]["ScoreSubmission"]["properties"]
    assert "score" in request_props  # nosec B101
    assert "play_time_seconds" in request_props  # nosec B101

    # Response shape: id (integer)
    response_props = schema["components"]["schemas"]["ScoreResponse"]["properties"]
    assert "id" in response_props  # nosec B101
    assert response_props["id"]["type"] == "integer"  # nosec B101


def test_leaderboard_be_001_5_s2_given_renamed_field_when_posted_then_422(
    auth_client, make_token
):
    # GIVEN — payload uses renamed field; token present so auth passes
    token = make_token()
    headers = {"Authorization": f"Bearer {token}"}

    # WHEN
    response = auth_client.post(
        "/scores",
        json={"score": 100, "duration_seconds": 30},
        headers=headers,
    )

    # THEN — renamed field not recognised; Pydantic returns 422
    assert response.status_code == 422  # nosec B101
    detail = response.json()["detail"]
    assert any("play_time_seconds" in str(e) for e in detail)  # nosec B101
