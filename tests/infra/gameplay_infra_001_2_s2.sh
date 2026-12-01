#!/usr/bin/env bash
# GAMEPLAY-INFRA-001.2-S2 — a failing game-logic test makes the Node 20
# container exit non-zero. The failing test is added to a temporary copy of
# web/; the real web/tests are never touched.

test_gameplay_infra_001_2_s2_given_failing_web_test_when_node20_vitest_run_then_exit_nonzero() {
    # GIVEN
    # a temporary copy of web/ under the repo (host paths outside the
    # workspace are not shared with the Docker VM); the real web/tests are
    # never touched
    local tmp_root tmp_web
    tmp_root="$(mktemp -d -p "$PWD" .webtest-XXXXXX)"
    tmp_web="$tmp_root/web"
    cp -r web "$tmp_web"
    rm -rf "$tmp_web/node_modules"
    cat > "$tmp_web/tests/deliberately-failing.test.ts" <<'EOF'
import { test, expect } from "vitest";

test("GAMEPLAY-INFRA-001.2-S2: deliberately failing test", () => {
  // GIVEN a broken assertion
  // WHEN the suite runs
  // THEN this test fails on purpose
  expect(1).toBe(2);
});
EOF

    # WHEN
    local output status
    output="$(docker run --rm -v "$tmp_web":/app -w /app node:20 \
        sh -c 'npm ci >/dev/null 2>&1 && npx vitest run' 2>&1)"
    status=$?

    # THEN
    # the container exits non-zero and prints the failure details
    if [ "$status" -eq 0 ]; then
        echo "FAIL: container exited 0 despite a failing test"
        docker run --rm -v "$tmp_root":/cleanup node:20 rm -rf /cleanup/web; rmdir "$tmp_root" 2>/dev/null
        return 1
    fi
    if ! echo "$output" | grep -q "deliberately failing test"; then
        echo "FAIL: no failure details printed"
        echo "$output" | tail -20
        docker run --rm -v "$tmp_root":/cleanup node:20 rm -rf /cleanup/web; rmdir "$tmp_root" 2>/dev/null
        return 1
    fi

    docker run --rm -v "$tmp_root":/cleanup node:20 rm -rf /cleanup/web; rmdir "$tmp_root" 2>/dev/null
    echo "PASS: failing test made the container exit $status with failure details"
}
