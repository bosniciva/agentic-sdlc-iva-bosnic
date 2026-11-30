"""FastAPI application — Score Endpoint."""

from fastapi import Depends, FastAPI, HTTPException, Request
from pydantic import BaseModel

from pacman.auth import verify_token
from pacman.score_validation import ImplausibleScoreError, validate_score

app = FastAPI()

# Auth config is set on app.state so tests can inject a fake identity provider.
# Production startup must replace this with real OIDC values.
app.state.auth_config = {
    "public_key": None,
    "algorithm": "RS256",
    "audience": None,
    "issuer": None,
}

# Repository is set on app.state so tests can inject a tmp-path instance.
# Production startup must replace this with the real db path.
app.state.repository = None


class ScoreSubmission(BaseModel):
    score: int
    play_time_seconds: int


class ScoreResponse(BaseModel):
    id: int


@app.post("/scores", response_model=ScoreResponse, status_code=201)
def submit_score(
    request: Request,
    body: ScoreSubmission,
    claims: dict = Depends(verify_token),  # noqa: B008
) -> ScoreResponse:
    """Accept a score submission and return its assigned id."""
    try:
        validate_score(score=body.score, play_time_seconds=body.play_time_seconds)
    except ImplausibleScoreError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    repo = request.app.state.repository
    row_id = repo.save(
        subject_id=claims["sub"],
        display_name=claims["name"],
        score=body.score,
        play_time_seconds=body.play_time_seconds,
    )
    return ScoreResponse(id=row_id)
