"""Shared pytest fixtures for the leaderboard test suite."""

import time

import pytest
from cryptography.hazmat.backends import default_backend
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from jose import jwt

from pacman.app import app
from pacman.repository import Repository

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
def tmp_db_path(tmp_path_factory):
    """Temporary SQLite file path for the session; cleaned up automatically."""
    return str(tmp_path_factory.mktemp("db") / "test.db")


@pytest.fixture(autouse=True)
def restore_app_state():
    """Snapshot shared app.state and restore it after each test.

    Some tests (e.g. the settings wiring tests) replace app.state.auth_config
    and app.state.repository with production-shaped values; without this
    fixture those values would leak into later tests (LEADERBOARD-INFRA-001.4).
    """
    saved_auth_config = app.state.auth_config
    saved_repository = app.state.repository
    yield
    app.state.auth_config = saved_auth_config
    app.state.repository = saved_repository


@pytest.fixture(scope="session")
def auth_client(rsa_key_pair, tmp_db_path):
    """TestClient with the fake identity provider and a temporary Repository."""
    app.state.auth_config = {
        "public_key": rsa_key_pair.public_key(),
        "algorithm": ALGORITHM,
        "audience": FAKE_AUDIENCE,
        "issuer": FAKE_ISSUER,
    }
    app.state.repository = Repository(tmp_db_path)
    return TestClient(app)


@pytest.fixture()
def fresh_client(rsa_key_pair, tmp_path):
    """TestClient backed by a brand-new, empty SQLite file — one per test."""
    app.state.auth_config = {
        "public_key": rsa_key_pair.public_key(),
        "algorithm": ALGORITHM,
        "audience": FAKE_AUDIENCE,
        "issuer": FAKE_ISSUER,
    }
    db_path = str(tmp_path / "fresh.db")
    app.state.repository = Repository(db_path)
    yield TestClient(app), db_path
