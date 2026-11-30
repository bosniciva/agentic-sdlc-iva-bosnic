"""FastAPI application — Score Endpoint."""

from fastapi import Depends, FastAPI
from pydantic import BaseModel

from pacman.auth import verify_token

app = FastAPI()

# Auth config is set on app.state so tests can inject a fake identity provider.
# Production startup must replace this with real OIDC values.
app.state.auth_config = {
    "public_key": None,
    "algorithm": "RS256",
    "audience": None,
    "issuer": None,
}


class ScoreSubmission(BaseModel):
    score: int
    play_time_seconds: int


class ScoreResponse(BaseModel):
    id: int


@app.post("/scores", response_model=ScoreResponse, status_code=201)
def submit_score(
    body: ScoreSubmission,
    _claims: dict = Depends(verify_token),  # noqa: B008
) -> ScoreResponse:
    """Accept a score submission and return its assigned id."""
    return ScoreResponse(id=0)
