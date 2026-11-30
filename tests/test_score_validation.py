import pytest

from pacman.score_validation import MAX_SCORE, ImplausibleScoreError, validate_score


def test_leaderboard_be_001_3_s2_score_above_max_is_rejected():
    # GIVEN
    score = MAX_SCORE + 1

    # WHEN
    with pytest.raises(ImplausibleScoreError) as error:
        validate_score(score)

    # THEN
    assert "score" in str(error.value)  # nosec B101
