#!/usr/bin/env bash
# LEADERBOARD-INFRA-001.5-S2 — rejected submission (401) is logged without
# the token; no request body in docker logs.

_wait_healthy() {
    local waited=0
    while [ "$(docker compose ps api --format '{{.Health}}' 2>/dev/null)" != "healthy" ]; do
        sleep 2
        waited=$((waited + 2))
        if [ "$waited" -ge "$1" ]; then
            return 1
        fi
    done
    return 0
}

test_leaderboard_infra_001_5_s2_given_submission_without_token_when_sent_then_401_logged_without_token() {
    # GIVEN
    docker compose down -v >/dev/null 2>&1
    docker compose up -d --build api >/dev/null 2>&1
    _wait_healthy 60 || { echo "FAIL: api not healthy"; return 1; }

    # WHEN
    local since status
    since="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    sleep 1
    status="$(curl -s -o /dev/null -w '%{http_code}' \
        -H 'Content-Type: application/json' \
        -d '{"score": 100, "play_time_seconds": 30}' \
        http://localhost:8000/scores)"
    if [ "$status" != "401" ]; then
        echo "FAIL: expected 401, got: $status"
        return 1
    fi
    sleep 1

    # THEN
    local logs lines matching
    logs="$(docker compose logs --since "$since" api 2>/dev/null)"

    lines="$(echo "$logs" | grep -c 'POST /scores' || true)"
    if [ "$lines" -ne 1 ]; then
        echo "FAIL: expected exactly 1 log line for the request, got: $lines"
        return 1
    fi
    matching="$(echo "$logs" | grep -E 'POST /scores 401 [0-9]+ms')"
    if [ -z "$matching" ]; then
        echo "FAIL: no log line with method, path, status 401 and duration"
        return 1
    fi

    # no token value and no request body appear in the logs
    if echo "$logs" | grep -q 'play_time_seconds'; then
        echo "FAIL: request body found in logs"
        return 1
    fi
    if echo "$logs" | grep -qi 'authorization\|bearer'; then
        echo "FAIL: token value found in logs"
        return 1
    fi

    echo "PASS: 401 logged once with fields, no token or body"
}
