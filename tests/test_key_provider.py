"""JWKS key provider — fetch signing keys, cache with TTL, select by kid.

Story under fix: LEADERBOARD-BE-001.2 (Auth Verification, Q5).
New scenarios extend the story's S1–S5 numbering (docs are not edited).
"""

from cryptography.hazmat.primitives.asymmetric import rsa
from jose import jwk

GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs"


def _generate_keypair():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


def _public_jwk(private_key, kid):
    """Return an RSA JWKS entry for the private key's public half."""
    constructed = jwk.construct(private_key.public_key(), "RS256")
    entry = constructed.to_dict()
    entry["kid"] = kid
    return entry


def test_leaderboard_be_001_2_s6_given_jwks_when_key_requested_then_public_key_selected_by_kid():  # noqa: E501
    # GIVEN
    from pacman.key_provider import JwksKeyProvider

    private_key = _generate_keypair()
    jwks_entry = _public_jwk(private_key, kid="key-1")
    requested_urls = []

    def fake_fetch(url):
        requested_urls.append(url)
        return {"keys": [jwks_entry]}

    provider = JwksKeyProvider(fetch=fake_fetch, jwks_url=GOOGLE_JWKS_URL)

    # WHEN
    public_key = provider.get_public_key("key-1")

    # THEN
    assert requested_urls == [GOOGLE_JWKS_URL]  # nosec B101
    assert public_key.to_dict()["n"] == jwks_entry["n"]  # nosec B101
    assert public_key.to_dict()["e"] == jwks_entry["e"]  # nosec B101


def test_leaderboard_be_001_2_s7_given_multiple_keys_when_kid_matches_then_matching_key_returned():  # noqa: E501
    # GIVEN
    from pacman.key_provider import JwksKeyProvider

    first_key = _generate_keypair()
    second_key = _generate_keypair()
    other_entry = _public_jwk(first_key, kid="other-kid")
    wanted_entry = _public_jwk(second_key, kid="wanted-kid")

    def fake_fetch(url):
        return {"keys": [other_entry, wanted_entry]}

    provider = JwksKeyProvider(fetch=fake_fetch, jwks_url=GOOGLE_JWKS_URL)

    # WHEN
    public_key = provider.get_public_key("wanted-kid")

    # THEN
    assert public_key.to_dict()["n"] == wanted_entry["n"]  # nosec B101
    assert public_key.to_dict()["n"] != other_entry["n"]  # nosec B101


def test_leaderboard_be_001_2_s8_given_unknown_kid_when_posted_then_401_no_stack_trace(
    tmp_path, caplog
):
    # GIVEN
    import logging
    import time as _time

    from fastapi.testclient import TestClient
    from jose import jwt as _jwt

    from pacman.app import app
    from pacman.key_provider import JwksKeyProvider
    from pacman.repository import Repository

    known_key = _generate_keypair()
    known_entry = _public_jwk(known_key, kid="known-kid")
    signing_key = _generate_keypair()

    provider = JwksKeyProvider(
        fetch=lambda url: {"keys": [known_entry]},
        jwks_url=GOOGLE_JWKS_URL,
    )
    app.state.auth_config = {
        "public_key": None,
        "algorithm": "RS256",
        "audience": "client-id",
        "issuer": "https://accounts.google.com",
        "key_provider": provider,
    }
    app.state.repository = Repository(str(tmp_path / "unknown-kid.db"))

    now = int(_time.time())
    token = _jwt.encode(
        {
            "sub": "sub-123",
            "name": "Alice",
            "iss": "https://accounts.google.com",
            "aud": "client-id",
            "iat": now,
            "exp": now + 3600,
        },
        signing_key,
        algorithm="RS256",
        headers={"kid": "unknown-kid"},
    )
    headers = {"Authorization": f"Bearer {token}"}

    # WHEN
    with caplog.at_level(logging.DEBUG):
        response = TestClient(app).post(
            "/scores", json={"score": 100, "play_time_seconds": 30}, headers=headers
        )

    # THEN
    assert response.status_code == 401  # nosec B101
    body = response.json()
    assert "detail" in body  # nosec B101
    assert "Traceback" not in response.text  # nosec B101
    assert token not in response.text  # nosec B101
    assert all(
        token not in record.getMessage() for record in caplog.records
    )  # nosec B101


def test_leaderboard_be_001_2_s9_given_cached_jwks_when_kid_requested_repeatedly_then_no_refetch_on_every_request():  # noqa: E501
    # GIVEN
    from pacman.key_provider import JwksKeyProvider

    private_key = _generate_keypair()
    entry = _public_jwk(private_key, kid="kid-1")
    calls = []

    def fake_fetch(url):
        calls.append(url)
        return {"keys": [entry]}

    provider = JwksKeyProvider(
        fetch=fake_fetch, jwks_url=GOOGLE_JWKS_URL, time_fn=lambda: 1000.0
    )

    # WHEN
    provider.get_public_key("kid-1")
    provider.get_public_key("kid-1")
    provider.get_public_key("kid-1")

    # THEN
    assert len(calls) == 1  # nosec B101


def test_leaderboard_be_001_2_s10_given_cache_ttl_expired_when_kid_requested_then_jwks_refetched():  # noqa: E501
    # GIVEN
    from pacman.key_provider import JwksKeyProvider

    private_key = _generate_keypair()
    entry = _public_jwk(private_key, kid="kid-1")
    calls = []
    clock = [1000.0]

    def fake_fetch(url):
        calls.append(url)
        return {"keys": [entry]}

    provider = JwksKeyProvider(
        fetch=fake_fetch,
        jwks_url=GOOGLE_JWKS_URL,
        ttl_seconds=3600.0,
        time_fn=lambda: clock[0],
    )

    # WHEN — first request caches; second request after TTL has expired
    provider.get_public_key("kid-1")
    clock[0] += 3600.0 + 1.0
    provider.get_public_key("kid-1")

    # THEN
    assert len(calls) == 2  # nosec B101


def test_leaderboard_be_001_2_s11_given_kid_not_found_when_refreshed_once_then_rotated_key_found():  # noqa: E501
    # GIVEN — cache holds the old key; the provider has since rotated to a new kid
    from pacman.key_provider import JwksKeyProvider

    old_key = _generate_keypair()
    new_key = _generate_keypair()
    old_entry = _public_jwk(old_key, kid="old-kid")
    new_entry = _public_jwk(new_key, kid="new-kid")
    calls = []
    state = {"keys": [old_entry]}

    def fake_fetch(url):
        calls.append(url)
        return {"keys": list(state["keys"])}

    provider = JwksKeyProvider(
        fetch=fake_fetch, jwks_url=GOOGLE_JWKS_URL, time_fn=lambda: 1000.0
    )

    # WHEN — old key cached, then rotation happens, then a token with new kid arrives
    provider.get_public_key("old-kid")
    state["keys"] = [new_entry]
    public_key = provider.get_public_key("new-kid")

    # THEN — exactly one refresh; rotated key found; cache then serves it
    assert len(calls) == 2  # nosec B101
    assert public_key.to_dict()["n"] == new_entry["n"]  # nosec B101
    provider.get_public_key("new-kid")
    assert len(calls) == 2  # nosec B101


def test_leaderboard_be_001_2_s12_given_key_fetch_fails_when_posted_then_503_no_stack_trace_no_token_in_logs(  # noqa: E501
    tmp_path, caplog
):
    # GIVEN
    import logging
    import time as _time

    from fastapi.testclient import TestClient
    from jose import jwt as _jwt

    from pacman.app import app
    from pacman.key_provider import JwksKeyProvider
    from pacman.repository import Repository

    signing_key = _generate_keypair()

    def failing_fetch(url):
        raise OSError("network unreachable")

    provider = JwksKeyProvider(fetch=failing_fetch, jwks_url=GOOGLE_JWKS_URL)
    app.state.auth_config = {
        "public_key": None,
        "algorithm": "RS256",
        "audience": "client-id",
        "issuer": "https://accounts.google.com",
        "key_provider": provider,
    }
    app.state.repository = Repository(str(tmp_path / "key-fetch-fail.db"))

    now = int(_time.time())
    token = _jwt.encode(
        {
            "sub": "sub-123",
            "name": "Alice",
            "iss": "https://accounts.google.com",
            "aud": "client-id",
            "iat": now,
            "exp": now + 3600,
        },
        signing_key,
        algorithm="RS256",
        headers={"kid": "kid-1"},
    )
    headers = {"Authorization": f"Bearer {token}"}

    # WHEN
    with caplog.at_level(logging.DEBUG):
        response = TestClient(app, raise_server_exceptions=False).post(
            "/scores", json={"score": 100, "play_time_seconds": 30}, headers=headers
        )

    # THEN — 503, never a 500 with a traceback
    assert response.status_code == 503  # nosec B101
    assert "Traceback" not in response.text  # nosec B101
    assert token not in response.text  # nosec B101
    # THEN — the token never appears in logs
    assert all(
        token not in record.getMessage() for record in caplog.records
    )  # nosec B101


def test_leaderboard_be_001_2_s13_given_malformed_jwks_payload_when_key_requested_then_key_fetch_error():  # noqa: E501
    # GIVEN
    import pytest

    from pacman.key_provider import JwksKeyProvider, KeyFetchError

    provider = JwksKeyProvider(
        fetch=lambda url: {"keys": "not-a-list"}, jwks_url=GOOGLE_JWKS_URL
    )

    # WHEN
    with pytest.raises(KeyFetchError) as excinfo:  # nosec B101
        provider.get_public_key("kid-1")

    # THEN
    assert isinstance(excinfo.value, KeyFetchError)  # nosec B101


def test_leaderboard_be_001_2_s17_given_env_when_app_configured_then_real_jwks_provider_wired(  # noqa: E501
    monkeypatch, tmp_path
):
    # GIVEN
    from pacman.app import app, configure_app
    from pacman.key_provider import JwksKeyProvider
    from pacman.settings import GOOGLE_JWKS_URL

    monkeypatch.setenv("OIDC_ISSUER", "https://accounts.google.com")
    monkeypatch.setenv("OIDC_CLIENT_ID", "client-abc")
    monkeypatch.setenv("DB_PATH", str(tmp_path / "prod.db"))

    # WHEN
    configure_app()

    # THEN
    provider = app.state.auth_config["key_provider"]
    assert isinstance(provider, JwksKeyProvider)  # nosec B101
    assert app.state.auth_config["public_key"] is None  # nosec B101
    assert provider._jwks_url == GOOGLE_JWKS_URL  # nosec B101
    assert (
        app.state.auth_config["issuer"] == "https://accounts.google.com"
    )  # nosec B101
    assert app.state.auth_config["audience"] == "client-abc"  # nosec B101
