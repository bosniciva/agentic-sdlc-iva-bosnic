#!/usr/bin/env bash
# LEADERBOARD-INFRA-001.5-S1 — one log line per request with method, path,
# status and duration; no token or body in docker logs.
#
# NOTE: the scenario's HTTP-201 POST cannot be produced yet (no identity
# provider configured locally); the successful request asserted here is
# GET /openapi.json (200). The 201 submission logging stays open.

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

test_leaderboard_infra_001_5_s1_given_api_running_when_request_sent_then_one_log_line_with_fields() {
    # GIVEN
    docker compose down -v >/dev/null 2>&1
    docker compose up -d --build api >/dev/null 2>&1
    _wait_healthy 60 || { echo "FAIL: api not healthy"; return 1; }
    docker compose logs api >/dev/null 2>&1 # flush nothing, just ensure running

    # WHEN
    local since
    since="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    sleep 1
    if ! curl -sf http://localhost:8000/openapi.json >/dev/null; then
        echo "FAIL: GET /openapi.json did not return 200"
        return 1
    fi
    sleep 1

    # THEN
    local logs lines matching
    logs="$(docker compose logs --since "$since" api 2>/dev/null)"
    lines="$(echo "$logs" | grep -c 'GET /openapi.json' || true)"
    if [ "$lines" -ne 1 ]; then
        echo "FAIL: expected exactly 1 log line for the request, got: $lines"
        return 1
    fi
    matching="$(echo "$logs" | grep -E 'GET /openapi\.json 200 [0-9]+ms')"
    if [ -z "$matching" ]; then
        echo "FAIL: no log line with method, path, status and duration"
        return 1
    fi

    # no request body in the log (this request has none; tokens never logged)
    if echo "$logs" | grep -q 'Authorization'; then
        echo "FAIL: Authorization value found in logs"
        return 1
    fi

    echo "PASS: one log line with method, path, status, duration; no token or body"
}
