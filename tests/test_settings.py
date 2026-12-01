"""LEADERBOARD-INFRA-001.4 — configuration via environment variables."""


def test_leaderboard_infra_001_4_s1_given_all_env_vars_set_when_settings_loaded_then_values_read_from_env(  # noqa: E501
    monkeypatch,
):
    # GIVEN
    monkeypatch.setenv("OIDC_ISSUER", "https://accounts.google.com")
    monkeypatch.setenv("OIDC_CLIENT_ID", "client-abc")
    monkeypatch.setenv("DB_PATH", "/data/test-scores.db")
    monkeypatch.setenv("PORT", "9000")

    # WHEN
    from pacman.settings import load_settings

    settings = load_settings()

    # THEN
    assert settings.oidc_issuer == "https://accounts.google.com"  # nosec B101
    assert settings.oidc_client_id == "client-abc"  # nosec B101
    assert settings.db_path == "/data/test-scores.db"  # nosec B101
    assert settings.port == 9000  # nosec B101
