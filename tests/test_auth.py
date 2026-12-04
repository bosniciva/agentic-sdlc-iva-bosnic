import time

from cryptography.hazmat.backends import default_backend
from cryptography.hazmat.primitives.asymmetric import rsa as _rsa
from fastapi.testclient import TestClient
from jose import jwt as _jwt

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


def test_leaderboard_be_001_2_s5_given_bad_signature_when_posted_then_401(
    auth_client,
):
    # GIVEN — token signed with a different private key (tampered signature)
    other_key = _rsa.generate_private_key(
        public_exponent=65537, key_size=2048, backend=default_backend()
    )
    claims = {
        "sub": "sub-123",
        "name": "Alice",
        "iss": "https://fake-idp.example.com",
        "aud": "fake-client-id",
        "iat": int(time.time()),
        "exp": int(time.time()) + 3600,
    }
    token = _jwt.encode(claims, other_key, algorithm="RS256")
    headers = {"Authorization": f"Bearer {token}"}

    # WHEN
    response = auth_client.post("/scores", json=VALID_PAYLOAD, headers=headers)

    # THEN
    assert response.status_code == 401  # nosec B101


def test_leaderboard_be_001_2_s14_given_iss_full_google_form_when_posted_then_accepted(
    auth_client, make_token
):
    # GIVEN — Google ID token, issuer full Google form
    token = make_token(iss="https://accounts.google.com")
    headers = {"Authorization": f"Bearer {token}"}

    # WHEN
    response = auth_client.post("/scores", json=VALID_PAYLOAD, headers=headers)

    # THEN
    assert response.status_code == 201  # nosec B101


def test_leaderboard_be_001_2_s15_given_iss_bare_google_form_when_posted_then_accepted(
    auth_client, make_token
):
    # GIVEN — Google ID token, issuer bare Google form
    token = make_token(iss="accounts.google.com")
    headers = {"Authorization": f"Bearer {token}"}

    # WHEN
    response = auth_client.post("/scores", json=VALID_PAYLOAD, headers=headers)

    # THEN
    assert response.status_code == 201  # nosec B101


def test_leaderboard_be_001_2_s16_given_iss_not_google_when_posted_then_401(
    auth_client, make_token
):
    # GIVEN — well-formed signed token but issuer is neither Google form
    token = make_token(iss="https://evil.example.com")
    headers = {"Authorization": f"Bearer {token}"}

    # WHEN
    response = auth_client.post("/scores", json=VALID_PAYLOAD, headers=headers)

    # THEN
    assert response.status_code == 401  # nosec B101
