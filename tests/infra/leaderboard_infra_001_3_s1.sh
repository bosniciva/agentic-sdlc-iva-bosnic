#!/usr/bin/env bash
# LEADERBOARD-INFRA-001.3-S1 — score written before restart is readable after
# restart, SQLite file on the named Docker volume.
#
# NOTE: the scenario's HTTP-201 POST seeding cannot be produced yet (no
# identity provider is configured locally); the row is seeded through the
# Repository inside the container instead. The HTTP seeding stays open.

_wait_healthy() {
    # poll until the api service reports healthy, within $1 seconds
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

test_leaderboard_infra_001_3_s1_given_score_row_written_when_api_restarted_then_row_persists_on_volume() {
    # GIVEN
    docker compose down -v >/dev/null 2>&1
    docker compose up -d --build api >/dev/null 2>&1
    _wait_healthy 60 || { echo "FAIL: api not healthy"; return 1; }

    # a score row is written (HTTP 201 simulated via the app's Repository)
    docker compose exec -T api python -c "
from pacman.repository import Repository
Repository('/data/scores.db').save(
    subject_id='sub-123', display_name='Alice', score=200, play_time_seconds=45
)
" || { echo "FAIL: could not seed score row"; return 1; }

    # WHEN
    docker compose restart api >/dev/null 2>&1

    # THEN
    # api reports healthy again
    _wait_healthy 60 || { echo "FAIL: api not healthy after restart"; return 1; }

    # the row written before the restart is still present
    local count
    count="$(docker compose exec -T api python -c "import sqlite3, os; con = sqlite3.connect(os.environ['DB_PATH']); print(con.execute('SELECT COUNT(*) FROM scores').fetchone()[0])")"
    if [ "$(echo "$count" | tr -d '[:space:]')" != "1" ]; then
        echo "FAIL: expected 1 score row after restart, got: $count"
        return 1
    fi

    # the named volume is still attached and DB_PATH points into it
    local volume
    volume="$(docker compose ps api --format '{{.Name}}' >/dev/null 2>&1 && docker inspect --format '{{range .Mounts}}{{.Name}} -> {{.Destination}}{{"\n"}}{{end}}' "$(docker compose ps -q api)" | grep '/data')"
    if [ -z "$volume" ]; then
        echo "FAIL: no named volume mounted at /data"
        return 1
    fi

    echo "PASS: row persisted across restart on the named volume"
}
