import { describe, expect, test, vi } from "vitest";
import { Renderer } from "../src/renderer";
import { Maze, type Tile } from "../src/maze";

function fakeContext() {
  return {
    fillStyle: "",
    fillRect: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
  };
}

describe("GAMEPLAY-FE-002.3-S1: Renderer includes the current score in the frame", () => {
  test("given a game state with currentScore 500 when drawFrame is called then fillText references the value 500 and no exception or network call occurs", () => {
    // GIVEN
    // a canvas context mock, a maze and pacman on the start tile, and a
    // game state whose currentScore is 500
    const context = fakeContext();
    const fetchRecorder = vi.fn();
    globalThis.fetch = fetchRecorder as unknown as typeof fetch;
    const maze = new Maze();
    const pacman: Tile = maze.pacmanStart();
    const renderer = new Renderer();

    // WHEN
    renderer.drawFrame({ maze, pacman, score: 500 }, context);

    // THEN
    // at least one drawing call references the value 500 (via fillText)
    const textCalls = context.fillText.mock.calls.map((c) => String(c[0]));
    expect(
      textCalls.some((text) => text.includes("500")),
    ).toBe(true); // nosec
    // no exception was thrown (reaching here proves it)
    // 0 network calls were made
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
