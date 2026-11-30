"""Plausibility checks for submitted scores."""

# Temporary bound: the architecture does not define it yet (GAP-001).
MAX_SCORE = 100_000


class ImplausibleScoreError(ValueError):
    """Raised when a submitted score is not plausible."""


def validate_score(score: int) -> None:
    if score > MAX_SCORE:
        raise ImplausibleScoreError("Implausible score: above the maximum")
