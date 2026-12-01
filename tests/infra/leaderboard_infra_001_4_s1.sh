#!/usr/bin/env bash
# LEADERBOARD-INFRA-001.4-S1 — compose parts: api healthy, openapi.json served,
# env vars reach the container.

test_leaderboard_infra_001_4_s1_given_env_configured_api_when_compose_up_then_api_healthy_and_openapi_served() {
    # GIVEN
    # compose.yaml defines the api service with env vars; nothing is running.
    docker compose down -v >/dev/null 2>&1

    # WHEN
    docker compose up -d --build api >/dev/null 2>&1

    # THEN
    # api reports healthy within 60 seconds
    local waited=0
    until [ "$(docker compose ps api --format '{{.Health}}' 2>/dev/null)" = "healthy" ]; do
        sleep 2
        waited=$((waited + 2))
        if [ "$waited" -ge 60 ]; then
            echo "FAIL: api not healthy after 60s"
            return 1
        fi
    done

    # openapi.json is served with HTTP 200
    if ! curl -sf http://localhost:8000/openapi.json >/dev/null; then
        echo "FAIL: GET /openapi.json did not return 200"
        return 1
    fi

    # the configured env vars reach the container
    local issuer client_id
    issuer="$(docker compose exec -T api printenv OIDC_ISSUER)"
    client_id="$(docker compose exec -T api printenv OIDC_CLIENT_ID)"
    if [ -z "$issuer" ] || [ -z "$client_id" ]; then
        echo "FAIL: OIDC env vars not set in the api container"
        return 1
    fi

    echo "PASS: api healthy, openapi.json 200, env vars present"
}
