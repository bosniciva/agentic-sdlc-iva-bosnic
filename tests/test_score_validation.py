import pytest

from pacman.score_validation import (
    MAX_SCORE,
    MIN_PLAY_TIME_SECONDS,
    ImplausibleScoreError,
    validate_score,
)


def test_leaderboard_be_001_3_s2_score_above_max_is_rejected():
    # GIVEN
    score = MAX_SCORE + 1

    # WHEN
    with pytest.raises(ImplausibleScoreError) as error:
        validate_score(score)

    # THEN
    assert "score" in str(error.value)  # nosec B101


def test_leaderboard_be_001_3_s3_given_short_play_time_when_validated_then_rejected():
    # GIVEN
    play_time_seconds = MIN_PLAY_TIME_SECONDS - 1

    # WHEN
    with pytest.raises(ImplausibleScoreError) as error:
        validate_score(play_time_seconds=play_time_seconds)

    # THEN
    assert "play_time_seconds" in str(error.value)  # nosec B101
