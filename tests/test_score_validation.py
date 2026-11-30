import pytest

from pacman.score_validation import (
    MAX_SCORE,
    MIN_PLAY_TIME_SECONDS,
    ImplausibleScoreError,
    validate_score,
)


def test_leaderboard_be_001_3_s1_given_score_within_bounds_when_validated_then_passes():
    # GIVEN
    score = MAX_SCORE
    play_time_seconds = MIN_PLAY_TIME_SECONDS

    # WHEN / THEN — no exception raised
    validate_score(score=score, play_time_seconds=play_time_seconds)  # nosec B101


def test_leaderboard_be_001_3_s2_score_above_max_is_rejected():
    # GIVEN / WHEN
    with pytest.raises(ImplausibleScoreError) as error:
        validate_score(score=MAX_SCORE + 1, play_time_seconds=MIN_PLAY_TIME_SECONDS)

    # THEN
    assert "score" in str(error.value)  # nosec B101


def test_leaderboard_be_001_3_s3_given_short_play_time_when_validated_then_rejected():
    # GIVEN / WHEN
    with pytest.raises(ImplausibleScoreError) as error:
        validate_score(score=0, play_time_seconds=MIN_PLAY_TIME_SECONDS - 1)

    # THEN
    assert "play_time_seconds" in str(error.value)  # nosec B101
