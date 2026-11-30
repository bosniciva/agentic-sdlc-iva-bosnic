"""Plausibility checks for submitted scores."""

# Temporary bounds: the architecture does not define these yet (GAP-001).
MAX_SCORE = 100_000
MIN_PLAY_TIME_SECONDS = 30


class ImplausibleScoreError(ValueError):
    """Raised when a submitted score is not plausible."""


def validate_score(
    score: int = 0, play_time_seconds: int = MIN_PLAY_TIME_SECONDS
) -> None:
    if score > MAX_SCORE:
        raise ImplausibleScoreError("Implausible score: above the maximum")
    if play_time_seconds < MIN_PLAY_TIME_SECONDS:
        raise ImplausibleScoreError("Implausible play_time_seconds: below the minimum")
