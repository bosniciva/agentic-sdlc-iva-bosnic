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


def test_leaderboard_be_001_2_s6_given_jwks_when_key_requested_then_public_key_selected_by_kid():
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


def test_leaderboard_be_001_2_s7_given_multiple_keys_when_kid_matches_then_matching_key_returned():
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
