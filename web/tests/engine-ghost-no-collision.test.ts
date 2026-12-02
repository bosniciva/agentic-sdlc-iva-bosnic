import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze, type Tile } from "../src/maze";
import { recordingRenderer } from "./helpers/engine-deps";
import { mutableIntentSource } from "./helpers/mutable-intent";

describe("GAMEPLAY-FE-003.2-S2: No collision when tiles differ", () => {
  test("given all ghosts on tiles different from pacman's after the move when tick is called then scoring is not told and the ghost positions are updated", () => {
    // GIVEN
    // PacMan stands still on his start tile; the mocked Ghost AI moves
    // every ghost one tile up, into the ghost house's upper row
    const maze = new Maze();
    const starts = maze.ghostStarts();
    const up = (t: Tile): Tile => ({ row: t.row - 1, col: t.col });
    const onCollision = vi.fn();
    const renderer = recordingRenderer();
    const engine = new GameEngine(
      maze,
      mutableIntentSource(null).source,
      { drawFrame: renderer.drawFrame },
      {
        onPelletCollected: vi.fn(),
        onPowerPelletCollected: vi.fn(),
        currentScore: () => 0,
        onCollision,
      },
      { nextMove: up },
    );

    // WHEN
    engine.tick();

    // THEN
    expect(onCollision).not.toHaveBeenCalled(); // nosec
    expect(engine.ghostTiles()).toEqual(starts.map(up)); // nosec
    expect(renderer.frames[0].ghosts).toEqual(starts.map(up)); // nosec
  });
});
