#!/usr/bin/env bash
# LEADERBOARD-INFRA-001.2-S1 — both api and web services reach healthy
# status with one command on a machine with no database server.

source "$(dirname "${BASH_SOURCE[0]}")/helpers.sh"

test_leaderboard_infra_001_2_s1_given_clean_host_when_compose_up_then_both_services_healthy() {
    # GIVEN
    # the repository is checked out; no database server is running on the host
    docker compose down -v >/dev/null 2>&1

    # WHEN
    # one command starts the full system
    if ! docker compose up -d >/dev/null 2>&1; then
        echo "FAIL: docker compose up failed"
        return 1
    fi

    # THEN
    # both services healthy within 60 seconds
    if ! _wait_healthy 60 api; then
        echo "FAIL: api not healthy within 60s"
        return 1
    fi
    if ! _wait_healthy 60 web; then
        echo "FAIL: web not healthy within 60s"
        return 1
    fi

    # GET http://localhost:8080 returns 200 (SPA served by web)
    if ! curl -s -f http://localhost:8080 >/dev/null; then
        echo "FAIL: GET http://localhost:8080 not 200"
        return 1
    fi

    # GET http://localhost:8000/openapi.json returns 200 (API served by api)
    local status
    status="$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8000/openapi.json)"
    if [ "$status" != "200" ]; then
        echo "FAIL: GET openapi.json returned $status"
        return 1
    fi

    # 0 database servers installed or started on the host
    if pgrep -x mysqld >/dev/null || pgrep -x postgres >/dev/null; then
        echo "FAIL: a database server is running on the host"
        return 1
    fi

    echo "PASS: one-command start, both services healthy, no host database"
}
