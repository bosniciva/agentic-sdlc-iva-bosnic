"""Auth Verification — verify OIDC ID token before accepting a score."""

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from jose.exceptions import JWKError

from pacman.key_provider import KeyFetchError, UnknownKeyError

_bearer = HTTPBearer(auto_error=False)

_INVALID_HEADER_DETAIL = "invalid authorization header"
_INVALID_TOKEN_DETAIL = "invalid token"
_UNKNOWN_KEY_DETAIL = "unknown signing key"
_KEY_FETCH_DETAIL = "signing keys unavailable"
_KEY_FETCH_STATUS = 503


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
    algorithm = config.get("algorithm", "RS256")
    key = _resolve_key(token, config, algorithm)

    try:
        claims = jwt.decode(
            token,
            key,
            algorithms=[algorithm],
            audience=config.get("audience"),
            issuer=_accepted_issuers(config.get("issuer")),
        )
    except (JWTError, JWKError, ValueError, TypeError) as exc:
        raise HTTPException(status_code=401, detail=_INVALID_TOKEN_DETAIL) from exc

    return claims


def _accepted_issuers(configured_issuer: str | None) -> list[str]:
    """Accepted `iss` values: both Google forms plus the configured issuer.

    Google ID tokens carry one of the Google issuer forms; any other
    issuer is rejected. The story also
    requires the token's issuer to match the configured OIDC issuer.
    """
    from pacman.settings import GOOGLE_ACCEPTED_ISSUERS

    accepted = list(GOOGLE_ACCEPTED_ISSUERS)
    if configured_issuer and configured_issuer not in accepted:
        accepted.append(configured_issuer)
    return accepted


def _resolve_key(token: str, config: dict, algorithm: str):
    """Return key material for `jwt.decode`.

    Tests inject a fake provider's `public_key`; otherwise the JWKS
    `key_provider` selects the public key by the token header's `kid`.

    Raises HTTP 401 for a malformed token or unknown kid, HTTP 503 if
    the signing keys cannot be fetched. Never a 500 with a traceback.
    """
    public_key = config.get("public_key")
    if public_key is not None:
        return public_key

    try:
        header = jwt.get_unverified_header(token)
    except (JWTError, ValueError, TypeError) as exc:
        raise HTTPException(status_code=401, detail=_INVALID_HEADER_DETAIL) from exc

    provider = config.get("key_provider")
    if provider is None:
        raise HTTPException(status_code=_KEY_FETCH_STATUS, detail=_KEY_FETCH_DETAIL)

    kid = header.get("kid")
    try:
        return provider.get_public_key(kid)
    except UnknownKeyError as exc:
        raise HTTPException(status_code=401, detail=_UNKNOWN_KEY_DETAIL) from exc
    except KeyFetchError as exc:
        raise HTTPException(
            status_code=_KEY_FETCH_STATUS, detail=_KEY_FETCH_DETAIL
        ) from exc
    except Exception as exc:  # key provider must never surface as a 500
        raise HTTPException(
            status_code=_KEY_FETCH_STATUS, detail=_KEY_FETCH_DETAIL
        ) from exc
