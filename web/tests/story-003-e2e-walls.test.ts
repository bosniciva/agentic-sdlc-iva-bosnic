import { describe, expect, test } from "vitest";
import { startGameWithGhosts } from "./helpers/wired-game-ghosts";

describe("GAMEPLAY-STORY-003-S2: Ghosts move without crossing walls", () => {
  test("given a game in progress with four ghosts when the engine processes 60 frames then no ghost ever stands on a wall tile and the renderer draws the ghosts where they are", () => {
    // GIVEN
    // the real maze with all four ghosts in the ghost house, where several
    // of them have a wall in the direction they would like to go
    const { engine, maze, context, fetchRecorder } = startGameWithGhosts();
    expect(engine.ghostTiles()).toHaveLength(4); // nosec precondition

    // WHEN
    // the engine processes 60 frames
    for (let frame = 0; frame < 60; frame++) {
      engine.tick();

      // THEN
      // after every frame all four ghosts stand on corridor tiles only
      for (const ghost of engine.ghostTiles()) {
        expect(maze.isWalkable(ghost)).toBe(true); // nosec
      }
    }

    // THEN
    // the last frame was drawn with a rounded-top body on each ghost's current tile
    // (GAMEPLAY-FE-011.2 replaces the old fillRect square rendering)
    const drawn = context.arc.mock.calls.map(
      ([x, y]: number[]) => `${x},${y}`,
    );
    for (const ghost of engine.ghostTiles()) {
      expect(drawn).toContain(`${ghost.col * 16 + 8},${ghost.row * 16 + 8}`); // nosec
    }
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
