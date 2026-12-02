import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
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

describe("GAMEPLAY-FE-001.1-S2: Game Engine processes one frame — wall blocks move", () => {
  test("given intent up and a wall tile above when tick is called then position is unchanged and one frame is drawn", () => {
    // GIVEN
    // pacman starts on the P tile (row 23, col 14); the tile above
    // (row 22, col 14) is a wall tile in the fixed layout
    const maze = new Maze();
    const renderer = recordingRenderer();
    const engine = new GameEngine(maze, fakeInput("up"), {
      drawFrame: renderer.drawFrame,
    });

    // WHEN
    engine.tick();

    // THEN
    // pacman's tile position is unchanged
    expect(engine.pacmanTile()).toEqual({ row: 23, col: 14 }); // nosec
    // the renderer was called once with the unchanged position
    expect(renderer.frames).toHaveLength(1); // nosec
    expect(renderer.frames[0].pacman).toEqual({ row: 23, col: 14 }); // nosec
  });
});
