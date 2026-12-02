import { describe, expect, test } from "vitest";
import { startGameWithGhosts } from "./helpers/wired-game-ghosts";

describe("GAMEPLAY-STORY-003-S1: A ghost moves toward PacMan and a collision costs a life", () => {
  test("given 3 lives and a ghost whose next step enters pacman's tile when the engine processes the next frame then 2 lives remain and every character returns to its start tile", () => {
    // GIVEN
    // a one-row corridor: PacMan on column 1, the four ghosts on columns
    // 2-5, so ghost 0's next step enters PacMan's tile
    const { engine, scoring, maze, fetchRecorder } = startGameWithGhosts(["#PGGGG#"]);
    const pacmanStart = maze.pacmanStart();
    const ghostStarts = maze.ghostStarts();
    expect(scoring.livesRemaining()).toBe(3); // nosec precondition

    // WHEN
    // the engine processes the next frame and ghost 0 moves onto PacMan
    engine.tick();

    // THEN
    // the collision cost exactly one life
    expect(scoring.livesRemaining()).toBe(2); // nosec
    // PacMan and all four ghosts are back on their start tiles
    expect(engine.pacmanTile()).toEqual(pacmanStart); // nosec
    expect(engine.ghostTiles()).toEqual(ghostStarts); // nosec
    // no network request was made
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
