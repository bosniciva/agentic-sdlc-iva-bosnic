#!/usr/bin/env bash
# GAMEPLAY-INFRA-001.1-S1 — web service starts and serves the SPA locally.

source "$(dirname "${BASH_SOURCE[0]}")/helpers.sh"

test_gameplay_infra_001_1_s1_given_web_image_built_when_compose_up_then_web_healthy_serves_spa() {
    # GIVEN
    # Docker and Compose are installed; the repository is checked out.
    docker compose down -v >/dev/null 2>&1

    # WHEN
    if ! docker compose up -d --build >/dev/null 2>&1; then
        echo "FAIL: docker compose up failed"
        return 1
    fi

    # THEN
    # both services healthy within 60 seconds
    if ! _wait_healthy 60 web; then
        echo "FAIL: web service not healthy within 60s"
        return 1
    fi
    if ! _wait_healthy 60 api; then
        echo "FAIL: api service not healthy within 60s"
        return 1
    fi

    # GET / returns HTTP 200 with the React SPA HTML
    local body
    if ! body="$(curl -s -f http://localhost:8080)"; then
        echo "FAIL: GET http://localhost:8080 did not return 200"
        return 1
    fi
    if ! echo "$body" | grep -q "<div id=\"root\">"; then
        echo "FAIL: response is not the SPA HTML"
        return 1
    fi

    # /api/ is forwarded to the api service, not served as a static file
    local status
    status="$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8080/api/openapi.json)"
    if [ "$status" != "200" ]; then
        echo "FAIL: /api/ not forwarded to api (status $status)"
        return 1
    fi

    echo "PASS: web healthy, SPA served, /api forwarded"
}
