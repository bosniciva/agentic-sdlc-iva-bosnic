import { expect, test, vi } from "vitest";
import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";

function makeContext() {
  return {
    fillStyle: "" as unknown,
    fillRect: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
  };
}

test("GAMEPLAY-FE-010.3-S1: given a fake Canvas 2D context that records fillText calls and a GameState with isPaused = true when Renderer.drawFrame(gameState, context) is called once then at least one fillText call contains the string \"Paused\"", () => {
  // GIVEN
  const maze = new Maze(["#P.#"]);
  const context = makeContext();
  const renderer = new Renderer();

  // WHEN
  renderer.drawFrame(
    { maze, pacman: maze.pacmanStart(), isPaused: true },
    context,
  );

  // THEN
  const calls = context.fillText.mock.calls as [string, number, number][];
  expect(calls.some(([text]) => text.includes("Paused"))).toBe(true); // nosec
});
