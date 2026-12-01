#!/usr/bin/env bash
# GAMEPLAY-INFRA-001.2-S1 — Vitest runs game-logic tests with no browser or
# API in a Node 20 container.

test_gameplay_infra_001_2_s1_given_web_sources_present_when_node20_vitest_run_then_exit_zero() {
    # GIVEN
    # web/ contains the sources and vitest.config.ts; no browser and no API
    docker compose down -v >/dev/null 2>&1

    # WHEN
    local output
    if ! output="$(docker run --rm -v "$PWD/web":/app -w /app node:20 \
        sh -c 'npm ci >/dev/null 2>&1 && npx vitest run' 2>&1)"; then
        echo "FAIL: vitest run exited non-zero"
        echo "$output" | tail -20
        return 1
    fi

    # THEN
    # the container prints the Vitest summary and exits 0 (asserted above)
    if ! echo "$output" | grep -q "Test Files"; then
        echo "FAIL: no Vitest summary printed"
        echo "$output" | tail -20
        return 1
    fi

    echo "PASS: Vitest suite passed in Node 20 container, no browser or API"
}
