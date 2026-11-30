"""FastAPI application — Score Endpoint."""

from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI()


class ScoreSubmission(BaseModel):
    score: int
    play_time_seconds: int


class ScoreResponse(BaseModel):
    id: int


@app.post("/scores", response_model=ScoreResponse, status_code=201)
def submit_score(body: ScoreSubmission) -> ScoreResponse:
    """Accept a score submission and return its assigned id."""
    return ScoreResponse(id=0)
