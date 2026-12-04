#!/usr/bin/env bash
# GAMEPLAY-INFRA-001.1-S2 — the SPA image is built and run locally with
# docker build / docker run (the identical command the CI pipeline runs).

source "$(dirname "${BASH_SOURCE[0]}")/helpers.sh"

test_gameplay_infra_001_1_s2_given_frontend_sources_when_docker_build_and_run_then_spa_served() {
    # GIVEN
    # frontend sources and web/Dockerfile.web are present; free port 8080
    docker compose down -v >/dev/null 2>&1

    # WHEN
    if ! docker build -q -f web/Dockerfile.web -t web web >/dev/null 2>&1; then
        echo "FAIL: docker build -f web/Dockerfile.web -t web exited non-zero"
        return 1
    fi
    docker run -d --rm --name web-s2 -p 8080:8080 web >/dev/null 2>&1

    # THEN
    # the container serves the SPA on 8080 (poll until it answers)
    local waited=0 body=""
    while ! body="$(curl -s http://localhost:8080 2>/dev/null)"; do
        sleep 1
        waited=$((waited + 1))
        if [ "$waited" -ge 30 ]; then
            echo "FAIL: no response from web container within 30s"
            docker stop web-s2 >/dev/null 2>&1
            return 1
        fi
    done
    if ! echo "$body" | grep -q "<div id=\"root\">"; then
        echo "FAIL: response is not the SPA HTML"
        docker stop web-s2 >/dev/null 2>&1
        return 1
    fi

    docker stop web-s2 >/dev/null 2>&1
    echo "PASS: web image built and SPA served via docker run"
}
