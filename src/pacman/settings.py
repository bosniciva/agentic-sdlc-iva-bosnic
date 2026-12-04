"""Settings — non-secret configuration from env vars (INFRA-001.4)."""

import os

REQUIRED_SETTINGS = ("OIDC_ISSUER", "OIDC_CLIENT_ID")

# Google OIDC ID-token issuers (LEADERBOARD-BE-001.2 / LEADERBOARD-BE-003.1).
# Google ID tokens use "https://accounts.google.com" (sometimes "accounts.google.com").
GOOGLE_ACCEPTED_ISSUERS = ("https://accounts.google.com", "accounts.google.com")

# Google JWKS endpoint for RS256 ID-token verification.
GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs"
DEFAULT_DB_PATH = "/data/scores.db"
DEFAULT_PORT = 8000


class MissingSettingError(Exception):
    """A required environment variable is not set."""


class Settings:
    def __init__(self, oidc_issuer: str, oidc_client_id: str, db_path: str, port: int):
        self.oidc_issuer = oidc_issuer
        self.oidc_client_id = oidc_client_id
        self.db_path = db_path
        self.port = port


def load_settings() -> Settings:
    """Read non-secret settings from the environment.

    OIDC_ISSUER and OIDC_CLIENT_ID are required; DB_PATH and PORT have defaults.
    """
    for name in REQUIRED_SETTINGS:
        if not os.environ.get(name):
            raise MissingSettingError(
                f"required environment variable {name} is not set"
            )
    return Settings(
        oidc_issuer=os.environ["OIDC_ISSUER"],
        oidc_client_id=os.environ["OIDC_CLIENT_ID"],
        db_path=os.environ.get("DB_PATH", DEFAULT_DB_PATH),
        port=int(os.environ.get("PORT", str(DEFAULT_PORT))),
    )
