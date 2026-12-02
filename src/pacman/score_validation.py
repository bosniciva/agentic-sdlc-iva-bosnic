"""Plausibility checks for submitted scores (LEADERBOARD-BE-004.1).

MAX_SCORE and MIN_PLAY_TIME_SECONDS are imported from constants and
re-exported here so that existing tests that do
  from pacman.score_validation import MAX_SCORE, MIN_PLAY_TIME_SECONDS
continue to work without modification.
"""

from pacman.constants import MAX_SCORE, MIN_PLAY_TIME_SECONDS

__all__ = [
    "MAX_SCORE",
    "MIN_PLAY_TIME_SECONDS",
    "ImplausibleScoreError",
    "validate_score",
]


class ImplausibleScoreError(ValueError):
    """Raised when a submitted score is not plausible."""


def validate_score(score: int, play_time_seconds: int) -> None:
    if score < 0 or score > MAX_SCORE:
        raise ImplausibleScoreError(f"Implausible score: must be in 0..{MAX_SCORE}")
    if play_time_seconds < MIN_PLAY_TIME_SECONDS:
        raise ImplausibleScoreError("Implausible play_time_seconds: below the minimum")
