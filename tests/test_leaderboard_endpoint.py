"""GET /leaderboard endpoint tests (LEADERBOARD-BE-002.1)."""

from pacman.repository import Repository


def test_leaderboard_be_002_1_s1_given_three_rows_when_get_leaderboard_then_ranked(
    fresh_client,
):
    # GIVEN — three rows: Alice 1200/40s, Bob 900/50s, Carol 500/30s
    client, db_path = fresh_client
    repo = Repository(db_path)
    repo.save(
        subject_id="sub-alice", display_name="Alice", score=1200, play_time_seconds=40
    )
    repo.save(subject_id="sub-bob", display_name="Bob", score=900, play_time_seconds=50)
    repo.save(
        subject_id="sub-carol",
        display_name="Carol",
        score=500,
        play_time_seconds=30,
    )

    # WHEN — GET /leaderboard with no Authorization header
    response = client.get("/leaderboard")

    # THEN — 200 with 3 ranked entries, highest score first
    assert response.status_code == 200  # nosec B101
    body = response.json()
    assert isinstance(body, list)  # nosec B101
    assert len(body) == 3  # nosec B101
    assert body[0] == {  # nosec B101
        "rank": 1,
        "display_name": "Alice",
        "score": 1200,
        "play_time_seconds": 40,
    }
    assert body[1]["rank"] == 2  # nosec B101
    assert body[1]["display_name"] == "Bob"  # nosec B101
    assert body[2]["rank"] == 3  # nosec B101
    assert body[2]["display_name"] == "Carol"  # nosec B101
    # subject_id must never appear in the response
    for entry in body:
        assert "subject_id" not in entry  # nosec B101


def test_leaderboard_be_002_1_s2_given_empty_db_when_get_leaderboard_then_200_empty(
    fresh_client,
):
    # GIVEN — no rows in the database
    client, _ = fresh_client

    # WHEN
    response = client.get("/leaderboard")

    # THEN — 200 with an empty list (not 404)
    assert response.status_code == 200  # nosec B101
    assert response.json() == []  # nosec B101


def test_leaderboard_be_002_1_s3_given_fifteen_rows_when_get_leaderboard_then_top_ten(
    fresh_client,
):
    # GIVEN — 15 rows with distinct scores 100 through 1500
    client, db_path = fresh_client
    repo = Repository(db_path)
    for i in range(1, 16):
        repo.save(
            subject_id=f"sub-{i}",
            display_name=f"Player{i}",
            score=i * 100,
            play_time_seconds=60,
        )

    # WHEN
    response = client.get("/leaderboard")

    # THEN — exactly 10 entries, rank 1 is score 1500, rank 10 is score 600
    assert response.status_code == 200  # nosec B101
    body = response.json()
    assert len(body) == 10  # nosec B101
    assert body[0]["rank"] == 1  # nosec B101
    assert body[0]["score"] == 1500  # nosec B101
    assert body[9]["rank"] == 10  # nosec B101
    assert body[9]["score"] == 600  # nosec B101
    # scores 100-500 must not appear
    returned_scores = {entry["score"] for entry in body}
    for excluded in range(100, 600, 100):
        assert excluded not in returned_scores  # nosec B101
