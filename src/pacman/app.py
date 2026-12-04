"""FastAPI application — Score Endpoint and Leaderboard Endpoint."""

import logging
import time

from fastapi import Depends, FastAPI, HTTPException, Request
from pydantic import BaseModel

from pacman.auth import verify_token
from pacman.key_provider import JwksKeyProvider, _http_fetch_jwks
from pacman.repository import Repository
from pacman.score_validation import ImplausibleScoreError, validate_score
from pacman.settings import GOOGLE_JWKS_URL, load_settings

_access_log = logging.getLogger("pacman.access")

LEADERBOARD_SIZE = 10

app = FastAPI()


@app.middleware("http")
async def _log_access(request: Request, call_next):
    """Log one line per request: method, path, status, duration in ms.

    Never logs the Authorization header, ID token, or request body.
    """
    start = time.monotonic()
    response = await call_next(request)
    duration_ms = int((time.monotonic() - start) * 1000)
    _access_log.info(
        "%s %s %s %dms",
        request.method,
        request.url.path,
        response.status_code,
        duration_ms,
    )
    return response


# Auth config is set on app.state so tests can inject a fake identity provider.
# Production configuration comes from environment variables (LEADERBOARD-INFRA-001.4).
app.state.auth_config = {}

# Repository is set on app.state so tests can inject a tmp-path instance.
# Production configuration comes from the DB_PATH environment variable.
app.state.repository = None


def configure_app() -> None:
    """Wire non-secret settings from the environment into the app."""
    settings = load_settings()
    # Production sources RS256 verification keys from the provider's JWKS
    # endpoint; tests inject their own `public_key` instead.
    app.state.auth_config = {
        "public_key": None,
        "algorithm": "RS256",
        "audience": settings.oidc_client_id,
        "issuer": settings.oidc_issuer,
        "key_provider": JwksKeyProvider(
            fetch=_http_fetch_jwks,
            jwks_url=GOOGLE_JWKS_URL,
        ),
    }
    app.state.repository = Repository(settings.db_path)


class ScoreSubmission(BaseModel):
    score: int
    play_time_seconds: int


class ScoreResponse(BaseModel):
    id: int


class LeaderboardEntry(BaseModel):
    rank: int
    display_name: str
    score: int
    play_time_seconds: int


@app.get("/leaderboard", response_model=list[LeaderboardEntry])
def get_leaderboard(request: Request) -> list[LeaderboardEntry]:
    """Return the top LEADERBOARD_SIZE ranked entries. No token required."""
    repo: Repository = request.app.state.repository
    rows = repo.top_scores(LEADERBOARD_SIZE)
    return [
        LeaderboardEntry(
            rank=i + 1,
            display_name=row["display_name"],
            score=row["score"],
            play_time_seconds=row["play_time_seconds"],
        )
        for i, row in enumerate(rows)
    ]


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
