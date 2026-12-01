"""LEADERBOARD-INFRA-001.4 — configuration via environment variables."""

import pytest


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


def test_leaderboard_infra_001_4_s1_given_missing_oidc_issuer_when_settings_loaded_then_error_names_the_variable(  # noqa: E501
    monkeypatch,
):
    # GIVEN
    for name in ("OIDC_ISSUER", "OIDC_CLIENT_ID", "DB_PATH", "PORT"):
        monkeypatch.delenv(name, raising=False)
    from pacman.settings import MissingSettingError, load_settings

    # WHEN
    with pytest.raises(MissingSettingError) as excinfo:
        load_settings()  # nosec B106

    # THEN
    assert "OIDC_ISSUER" in str(excinfo.value)  # nosec B101


def test_leaderboard_infra_001_4_s1_given_missing_oidc_client_id_when_settings_loaded_then_error_names_the_variable(  # noqa: E501
    monkeypatch,
):
    # GIVEN
    monkeypatch.setenv("OIDC_ISSUER", "https://accounts.google.com")
    monkeypatch.delenv("OIDC_CLIENT_ID", raising=False)
    from pacman.settings import MissingSettingError, load_settings

    # WHEN
    with pytest.raises(MissingSettingError) as excinfo:
        load_settings()  # nosec B106

    # THEN
    assert "OIDC_CLIENT_ID" in str(excinfo.value)  # nosec B101


def test_leaderboard_infra_001_4_s1_given_only_required_vars_set_when_settings_loaded_then_defaults_applied(  # noqa: E501
    monkeypatch,
):
    # GIVEN
    monkeypatch.setenv("OIDC_ISSUER", "https://accounts.google.com")
    monkeypatch.setenv("OIDC_CLIENT_ID", "client-abc")
    monkeypatch.delenv("DB_PATH", raising=False)
    monkeypatch.delenv("PORT", raising=False)

    # WHEN
    from pacman.settings import load_settings

    settings = load_settings()

    # THEN
    assert settings.db_path == "/data/scores.db"  # nosec B101
    assert settings.port == 8000  # nosec B101


def test_leaderboard_infra_001_4_s1_given_env_vars_set_when_app_configured_then_settings_are_wired_in(  # noqa: E501
    monkeypatch,
    tmp_path,
):
    # GIVEN
    db_path = str(tmp_path / "wired.db")
    monkeypatch.setenv("OIDC_ISSUER", "https://accounts.google.com")
    monkeypatch.setenv("OIDC_CLIENT_ID", "client-abc")
    monkeypatch.setenv("DB_PATH", db_path)

    # WHEN
    from pacman.app import app, configure_app

    configure_app()

    # THEN
    assert (
        app.state.auth_config["issuer"] == "https://accounts.google.com"
    )  # nosec B101
    assert app.state.auth_config["audience"] == "client-abc"  # nosec B101
    assert app.state.repository is not None  # nosec B101
    assert app.state.repository._db_path == db_path  # nosec B101
