"""Settings — non-secret configuration from env vars (INFRA-001.4)."""

import os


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
    return Settings(
        oidc_issuer=os.environ["OIDC_ISSUER"],
        oidc_client_id=os.environ["OIDC_CLIENT_ID"],
        db_path=os.environ["DB_PATH"],
        port=int(os.environ["PORT"]),
    )
