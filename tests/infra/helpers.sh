#!/usr/bin/env bash
# Shared helpers for infra tests. Sourced by each test file.

_wait_healthy() {
    # poll until the given compose service reports healthy, within $1 seconds
    local service="${2:-api}"
    local waited=0
    while [ "$(docker compose ps "$service" --format '{{.Health}}' 2>/dev/null)" != "healthy" ]; do
        sleep 2
        waited=$((waited + 2))
        if [ "$waited" -ge "$1" ]; then
            return 1
        fi
    done
    return 0
}
