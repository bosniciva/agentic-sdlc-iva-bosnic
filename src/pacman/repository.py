"""Repository — reads and writes scores in SQLite."""

import sqlite3


class Repository:
    def __init__(self, db_path: str) -> None:
        self._db_path = db_path
        self._init_schema()

    @property
    def db_path(self) -> str:
        """Path of the SQLite database file backing this repository."""
        return self._db_path

    def _init_schema(self) -> None:
        with sqlite3.connect(self._db_path) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS scores (
                    id               INTEGER PRIMARY KEY AUTOINCREMENT,
                    subject_id       TEXT    NOT NULL,
                    display_name     TEXT    NOT NULL,
                    score            INTEGER NOT NULL,
                    play_time_seconds INTEGER NOT NULL
                )
                """
            )

    def save(
        self,
        subject_id: str,
        display_name: str,
        score: int,
        play_time_seconds: int,
    ) -> int:
        """Write one score row and return its auto-assigned id."""
        with sqlite3.connect(self._db_path) as conn:
            cursor = conn.execute(
                "INSERT INTO scores "
                "(subject_id, display_name, score, play_time_seconds) "
                "VALUES (?, ?, ?, ?)",
                (subject_id, display_name, score, play_time_seconds),
            )
            return cursor.lastrowid

    def top_scores(self, limit: int = 10) -> list[dict]:
        """Return the top *limit* rows ordered by score DESC, play_time ASC, id ASC.

        Each row is a dict with keys: display_name, score, play_time_seconds.
        The Google subject_id is never included in the result.
        """
        with sqlite3.connect(self._db_path) as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute(
                "SELECT display_name, score, play_time_seconds "
                "FROM scores "
                "ORDER BY score DESC, play_time_seconds ASC, id ASC "
                "LIMIT ?",
                (limit,),
            ).fetchall()
        return [dict(row) for row in rows]
