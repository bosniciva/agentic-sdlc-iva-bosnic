"""Shared pytest fixtures for Auth Verification tests."""

import time

import pytest
from cryptography.hazmat.backends import default_backend
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from jose import jwt

from pacman.app import app

ALGORITHM = "RS256"
FAKE_ISSUER = "https://fake-idp.example.com"
FAKE_AUDIENCE = "fake-client-id"


@pytest.fixture(scope="session")
def rsa_key_pair():
    private_key = rsa.generate_private_key(
        public_exponent=65537,
        key_size=2048,
        backend=default_backend(),
    )
    return private_key


@pytest.fixture(scope="session")
def make_token(rsa_key_pair):
    """Return a factory that mints signed JWT tokens."""

    def _make(
        sub="sub-123",
        name="Alice",
        iss=FAKE_ISSUER,
        aud=FAKE_AUDIENCE,
        exp_offset=3600,
    ):
        now = int(time.time())
        claims = {
            "sub": sub,
            "name": name,
            "iss": iss,
            "aud": aud,
            "iat": now,
            "exp": now + exp_offset,
        }
        return jwt.encode(claims, rsa_key_pair, algorithm=ALGORITHM)

    return _make


@pytest.fixture(scope="session")
def auth_client(rsa_key_pair):
    """TestClient with the fake identity provider wired into app.state."""
    app.state.auth_config = {
        "public_key": rsa_key_pair.public_key(),
        "algorithm": ALGORITHM,
        "audience": FAKE_AUDIENCE,
        "issuer": FAKE_ISSUER,
    }
    return TestClient(app)
