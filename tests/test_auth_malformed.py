"""Auth Verification — malformed header and wrong issuer (LEADERBOARD-BE-003.1)."""

import sqlite3

VALID_PAYLOAD = {"score": 100, "play_time_seconds": 30}
EXPECTED_MALFORMED_DETAIL = "invalid authorization header"


def test_leaderboard_be_003_1_s1_given_non_bearer_scheme_when_posted_then_401(
    fresh_client,
):
    # GIVEN — Authorization header uses Token scheme, not Bearer
    client, _ = fresh_client
    headers = {"Authorization": "Token abc123"}

    # WHEN
    response = client.post("/scores", json=VALID_PAYLOAD, headers=headers)

    # THEN
    assert response.status_code == 401  # nosec B101
    assert response.json()["detail"] == EXPECTED_MALFORMED_DETAIL  # nosec B101


def test_leaderboard_be_003_1_s2_given_empty_token_when_posted_then_401(
    fresh_client,
):
    # GIVEN — "Bearer " with nothing after the space
    client, _ = fresh_client
    headers = {"Authorization": "Bearer "}

    # WHEN
    response = client.post("/scores", json=VALID_PAYLOAD, headers=headers)

    # THEN
    assert response.status_code == 401  # nosec B101
    assert response.json()["detail"] == EXPECTED_MALFORMED_DETAIL  # nosec B101


def test_leaderboard_be_003_1_s3_given_wrong_issuer_when_posted_then_401_zero_rows(
    fresh_client, make_token
):
    # GIVEN — well-formed token but iss claim is from a different provider
    client, db_path = fresh_client
    token = make_token(iss="https://evil.example.com")
    headers = {"Authorization": f"Bearer {token}"}

    # WHEN
    response = client.post("/scores", json=VALID_PAYLOAD, headers=headers)

    # THEN
    assert response.status_code == 401  # nosec B101

    # THEN — 0 rows written
    conn = sqlite3.connect(db_path)
    rows = conn.execute("SELECT * FROM scores").fetchall()
    conn.close()
    assert len(rows) == 0  # nosec B101
