#!/usr/bin/env bash
# Run one infra test function or all test_* functions of a test file.
# Usage: bash scripts/run-infra-tests.sh tests/infra/<file>.sh [function]
# Always stops containers and removes test volumes on exit.

set -u

if [ "$#" -lt 1 ]; then
    echo "usage: $0 tests/infra/<file>.sh [function]" >&2
    exit 2
fi

TEST_FILE="$1"
ONLY_FUNCTION="${2:-}"

cleanup() {
    docker compose down -v >/dev/null 2>&1
}
trap cleanup EXIT

if [ ! -f "$TEST_FILE" ]; then
    echo "FAIL: test file not found: $TEST_FILE" >&2
    exit 1
fi

# shellcheck source=/dev/null
source "$TEST_FILE"

FAILED=0
for function in $(grep -o '^test_[a-z0-9_]*' "$TEST_FILE"); do
    if [ -n "$ONLY_FUNCTION" ] && [ "$function" != "$ONLY_FUNCTION" ]; then
        continue
    fi
    if "$function"; then
        echo "PASS: $function"
    else
        echo "FAIL: $function"
        FAILED=1
    fi
done

exit "$FAILED"
