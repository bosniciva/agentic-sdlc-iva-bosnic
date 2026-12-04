import pacman


def test_leaderboard_infra_001_1_package_imports():
    # GIVEN
    expected_version = "0.1.0"

    # WHEN
    actual_version = pacman.__version__

    # THEN
    assert actual_version == expected_version  # nosec B101
