import { describe, expect, test } from "vitest";
import { startGameWithGhosts } from "./helpers/wired-game-ghosts";

describe("GAMEPLAY-STORY-003-S3: A same-frame position swap counts as a collision", () => {
  test("given pacman on tile A and a ghost on the adjacent tile B when pacman enters B while the ghost enters A in the same frame then a life is lost and everyone returns to the start tiles", () => {
    // GIVEN
    // a one-row corridor: PacMan on A = column 1, ghost 0 on B = column 2
    // (adjacent), the other three ghosts far away on columns 7-9, so only
    // the swap with ghost 0 can cause a collision; PacMan is steered right,
    // into B
    const { target, engine, scoring, maze } = startGameWithGhosts(["#PG....GGG#"]);
    const pacmanStart = maze.pacmanStart();
    const ghostStarts = maze.ghostStarts();
    target.dispatch("keydown", "ArrowRight");

    // WHEN
    // PacMan moves into B while ghost 0 moves into A in the same frame
    engine.tick();

    // THEN
    // the swap counts as a collision: 2 lives remain
    expect(scoring.livesRemaining()).toBe(2); // nosec
    // all characters are back on their start tiles (PacMan had moved to B,
    // every ghost had moved one tile left)
    expect(engine.pacmanTile()).toEqual(pacmanStart); // nosec
    expect(engine.ghostTiles()).toEqual(ghostStarts); // nosec
  });
});
