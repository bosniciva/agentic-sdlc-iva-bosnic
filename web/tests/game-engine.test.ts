import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze, type Tile } from "../src/maze";
import type { GameState } from "../src/renderer";
import type { Intent } from "../src/input-handler";

function fakeInput(intent: Intent) {
  return { currentIntent: () => intent };
}

function recordingRenderer() {
  const frames: GameState[] = [];
  return {
    drawFrame: (state: GameState) => {
      frames.push(state);
    },
    frames,
  };
}

describe("GAMEPLAY-FE-001.1-S1: Game Engine processes one frame — valid move", () => {
  test("given intent right and an open tile when tick is called then pacman advances and one frame is drawn", () => {
    // GIVEN
    // pacman starts on the P tile (row 23, col 14); the tile to its right
    // (row 23, col 15) is an open corridor
    const maze = new Maze();
    const renderer = recordingRenderer();
    const fetchRecorder = vi.fn();
    globalThis.fetch = fetchRecorder as unknown as typeof fetch;
    const engine = new GameEngine(maze, fakeInput("right"), {
      drawFrame: renderer.drawFrame,
    });

    // WHEN
    engine.tick();

    // THEN
    // pacman's tile position advanced exactly one tile to the right
    expect(engine.pacmanTile()).toEqual({ row: 23, col: 15 } as Tile); // nosec
    // the renderer was called exactly once with the updated game state
    expect(renderer.frames).toHaveLength(1); // nosec
    expect(renderer.frames[0].pacman).toEqual({ row: 23, col: 15 }); // nosec
    // no network call was made
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
