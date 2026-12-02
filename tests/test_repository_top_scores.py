"""Repository.top_scores() — ordered top-N read with tie-break."""

from pacman.repository import Repository


def test_leaderboard_be_002_2_s1_given_tied_score_when_play_time_differs_then_faster(
    tmp_path,
):
    # GIVEN — two rows with the same score; Erin is faster (30 s) than Dan (40 s)
    db_path = str(tmp_path / "test.db")
    repo = Repository(db_path)
    repo.save(subject_id="sub-dan", display_name="Dan", score=900, play_time_seconds=40)
    repo.save(
        subject_id="sub-erin", display_name="Erin", score=900, play_time_seconds=30
    )

    # WHEN
    rows = repo.top_scores(10)

    # THEN — Erin before Dan
    assert len(rows) == 2  # nosec B101
    assert rows[0]["display_name"] == "Erin"  # nosec B101
    assert rows[1]["display_name"] == "Dan"  # nosec B101
