import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze, type Tile } from "../src/maze";
import { fakeInput, recordingRenderer } from "./helpers/engine-deps";

describe("GAMEPLAY-FE-003.2-S1: Engine moves ghosts and calls Scoring on collision", () => {
  test("given a mocked ghost ai that moves ghost 0 onto pacman's tile when tick is called once then scoring is notified once and everyone returns to their start tile", () => {
    // GIVEN
    // a maze, four ghosts on their start tiles, PacMan moving right from his
    // start tile onto P = (23,15); the mocked Ghost AI sends ghost 0 to P
    // and leaves the other three where they are
    const fetchRecorder = vi.fn();
    globalThis.fetch = fetchRecorder as unknown as typeof fetch;
    const maze = new Maze();
    const starts = maze.ghostStarts();
    const pacmanStart = maze.pacmanStart();
    const p: Tile = { row: pacmanStart.row, col: pacmanStart.col + 1 };
    const nextMove = vi.fn((ghost: Tile): Tile =>
      ghost.row === starts[0].row && ghost.col === starts[0].col ? p : ghost,
    );
    const onCollision = vi.fn();
    const renderer = recordingRenderer();
    const engine = new GameEngine(
      maze,
      fakeInput("right"),
      { drawFrame: renderer.drawFrame },
      {
        onPelletCollected: vi.fn(),
        onPowerPelletCollected: vi.fn(),
        currentScore: () => 0,
        onCollision,
      },
      { nextMove },
    );

    // WHEN
    engine.tick();

    // THEN
    // Ghost AI asked once per ghost, Scoring told exactly once
    expect(nextMove).toHaveBeenCalledTimes(4); // nosec
    expect(onCollision).toHaveBeenCalledTimes(1); // nosec
    // PacMan and all four ghosts are back on their start tiles
    expect(engine.pacmanTile()).toEqual(pacmanStart); // nosec
    expect(engine.ghostTiles()).toEqual(starts); // nosec
    // the Renderer was called once, with the reset positions
    expect(renderer.frames).toHaveLength(1); // nosec
    expect(renderer.frames[0].pacman).toEqual(pacmanStart); // nosec
    expect(renderer.frames[0].ghosts).toEqual(starts); // nosec
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
