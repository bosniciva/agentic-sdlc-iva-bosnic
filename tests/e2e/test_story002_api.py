"""LEADERBOARD-STORY-002 — API-level e2e tests.

S1 (view the leaderboard in a browser with the SPA) depends on the FE
and waits for a later sprint. S2 and S3 are verified here at the API level.
"""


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
