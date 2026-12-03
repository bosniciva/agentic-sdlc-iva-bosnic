"""JWKS key provider — fetch OIDC signing keys, cache with TTL, select by kid.

Auth Verification (LEADERBOARD-BE-001.2) verifies RS256 ID tokens. The public
keys come from the provider's JWKS endpoint. The fetch function is injectable
so tests never touch the network; production uses `_http_fetch_jwks`.
"""

from __future__ import annotations

import json
import time
import urllib.request
from collections.abc import Callable

from jose import jwk
from jose.exceptions import JWKError

FetchJwks = Callable[[str], dict]

#: Algorithm Google uses for OIDC ID-token signatures.
JWKS_ALGORITHM = "RS256"

#: Seconds a cached JWKS is trusted before it is fetched again.
JWKS_TTL_SECONDS = 3600.0

#: Timeout for the production HTTP fetch of the JWKS endpoint.
KEY_FETCH_TIMEOUT_SECONDS = 5.0


class KeyFetchError(Exception):
    """Google's keys could not be fetched or parsed."""


class UnknownKeyError(Exception):
    """No key matching the token header's kid is present in the JWKS."""


def _http_fetch_jwks(url: str) -> dict:
    """Fetch and parse a JWKS document over HTTP(S)."""
    request = urllib.request.Request(url, headers={"Accept": "application/json"})
    with urllib.request.urlopen(request, timeout=KEY_FETCH_TIMEOUT_SECONDS) as resp:  # nosec B310
        body = resp.read()
    return json.loads(body.decode("utf-8"))


class JwksKeyProvider:
    """Selects public keys by `kid`, caching the JWKS with a TTL."""

    def __init__(
        self,
        fetch: FetchJwks,
        jwks_url: str,
        ttl_seconds: float = JWKS_TTL_SECONDS,
        time_fn: Callable[[], float] = time.monotonic,
    ):
        self._fetch = fetch
        self._jwks_url = jwks_url
        self._ttl_seconds = ttl_seconds
        self._time_fn = time_fn
        self._cache: list[dict] | None = None
        self._cache_expires_at = 0.0

    def get_public_key(self, kid: str | None):
        """Return the constructed public key for `kid`.

        Raises UnknownKeyError if no key matches (after one refresh for
        key rotation), KeyFetchError if the JWKS cannot be fetched or used.
        """
        keys = self._keys(force_refresh=False)
        match = self._find_kid(keys, kid)
        if match is None:
            # Key rotation: refresh once, then retry the lookup.
            keys = self._keys(force_refresh=True)
            match = self._find_kid(keys, kid)
        if match is None:
            raise UnknownKeyError("no signing key for kid")
        return self._construct(match)

    @staticmethod
    def _find_kid(keys: list[dict], kid: str | None) -> dict | None:
        for key in keys:
            if key.get("kid") == kid:
                return key
        return None

    @staticmethod
    def _construct(jwk_entry: dict):
        try:
            return jwk.construct(jwk_entry, JWKS_ALGORITHM)
        except (JWKError, ValueError, TypeError, KeyError) as exc:
            raise KeyFetchError("signing key could not be constructed") from exc

    def _keys(self, force_refresh: bool) -> list[dict]:
        now = self._time_fn()
        if (
            not force_refresh
            and self._cache is not None
            and now < self._cache_expires_at
        ):
            return self._cache
        keys = self._load_keys()
        self._cache = keys
        self._cache_expires_at = now + self._ttl_seconds
        return keys

    def _load_keys(self) -> list[dict]:
        try:
            payload = self._fetch(self._jwks_url)
        except Exception as exc:
            raise KeyFetchError("JWKS endpoint could not be fetched") from exc
        if not isinstance(payload, dict) or not isinstance(payload.get("keys"), list):
            raise KeyFetchError("JWKS payload is malformed")
        return [k for k in payload["keys"] if isinstance(k, dict)]
