"""LEADERBOARD-STORY-002 — API-level e2e tests.

S1 (view the leaderboard in a browser with the SPA) depends on the FE
and waits for a later sprint. S2 and S3 are verified here at the API level.
"""

from pacman.repository import Repository


def test_leaderboard_story_002_s2_given_empty_db_when_get_leaderboard_then_200_empty(
    fresh_client,
):
    # GIVEN — no scores have been submitted; the database is empty
    client, _ = fresh_client

    # WHEN — a GET request is sent to /leaderboard with no Authorization header
    response = client.get("/leaderboard")

    # THEN — HTTP 200 with an empty JSON array (not 404)
    assert response.status_code == 200  # nosec B101
    assert response.json() == []  # nosec B101
    # No sign-in is requested anywhere in the flow
    assert "WWW-Authenticate" not in response.headers  # nosec B101


def test_leaderboard_story_002_s3_given_fifteen_rows_when_get_leaderboard_then_top_ten(
    fresh_client,
):
    # GIVEN — 15 submitted scores with distinct values 100 through 1500
    client, db_path = fresh_client
    repo = Repository(db_path)
    for i in range(1, 16):
        repo.save(
            subject_id=f"sub-{i}",
            display_name=f"Player{i}",
            score=i * 100,
            play_time_seconds=60,
        )

    # WHEN — GET /leaderboard, no Authorization header
    response = client.get("/leaderboard")

    # THEN — exactly 10 entries, rank 1 score 1500, rank 10 score 600
    assert response.status_code == 200  # nosec B101
    body = response.json()
    assert len(body) == 10  # nosec B101
    assert body[0]["rank"] == 1  # nosec B101
    assert body[0]["score"] == 1500  # nosec B101
    assert body[9]["rank"] == 10  # nosec B101
    assert body[9]["score"] == 600  # nosec B101
    # scores 100–500 must not appear
    returned_scores = {entry["score"] for entry in body}
    for excluded in range(100, 600, 100):
        assert excluded not in returned_scores  # nosec B101
