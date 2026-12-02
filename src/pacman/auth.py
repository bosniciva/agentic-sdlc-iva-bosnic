"""Auth Verification — verify OIDC ID token before accepting a score."""

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

_bearer = HTTPBearer(auto_error=False)

_INVALID_HEADER_DETAIL = "invalid authorization header"


def verify_token(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),  # noqa: B008
) -> dict:
    """Verify the Bearer token and return its decoded claims.

    Raises HTTP 401 if the token is missing, expired, has the wrong issuer
    or audience, or has an invalid signature.

    Raises HTTP 401 with detail "invalid authorization header" when the
    Authorization header is present but does not use the Bearer scheme,
    has an empty token, or is otherwise malformed.
    """
    raw_header = request.headers.get("Authorization")

    if credentials is None:
        # Header is present but was not recognised as Bearer by HTTPBearer
        if raw_header is not None:
            raise HTTPException(status_code=401, detail=_INVALID_HEADER_DETAIL)
        raise HTTPException(status_code=401, detail="Authorization header missing")

    token = credentials.credentials
    # Empty token: "Bearer " with nothing after the space
    if not token:
        raise HTTPException(status_code=401, detail=_INVALID_HEADER_DETAIL)

    config = request.app.state.auth_config

    try:
        claims = jwt.decode(
            token,
            config["public_key"],
            algorithms=[config["algorithm"]],
            audience=config["audience"],
            issuer=config["issuer"],
        )
    except JWTError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc

    return claims
