import { describe, expect, test, vi } from "vitest";
import { Renderer } from "../src/renderer";
import { Maze, type Tile } from "../src/maze";

function fakeContext() {
  return {
    fillRect: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    fillStyle: "",
  };
}

describe("GAMEPLAY-FE-001.4-S1: Renderer draws a frame without throwing errors", () => {
  test("given a canvas context mock and a game state when drawFrame is called then at least one drawing call is made", () => {
    // GIVEN
    const context = fakeContext();
    const maze = new Maze();
    const pacman: Tile = maze.pacmanStart();
    const renderer = new Renderer();

    // WHEN
    renderer.drawFrame({ maze, pacman }, context);

    // THEN
    // no exception is thrown (reaching here proves it) and the context
    // received at least one drawing call
    expect(context.fillRect).toHaveBeenCalled(); // nosec
  });
});
