"""Auth Verification — verify OIDC ID token before accepting a score."""

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

_bearer = HTTPBearer(auto_error=False)


def verify_token(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),  # noqa: B008
) -> dict:
    """Verify the Bearer token and return its decoded claims.

    Raises HTTP 401 if the token is missing, expired, has the wrong issuer
    or audience, or has an invalid signature.
    """
    if credentials is None:
        raise HTTPException(status_code=401, detail="Authorization header missing")

    token = credentials.credentials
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
