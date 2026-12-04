import { describe, expect, test, vi } from "vitest";
import { Renderer } from "../src/renderer";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-001.4-S2: Renderer makes no network calls across 60 frames", () => {
  test("given a network-call recorder when drawFrame runs 60 times then 0 calls are recorded", () => {
    // GIVEN
    const fetchRecorder = vi.fn();
    globalThis.fetch = fetchRecorder as unknown as typeof fetch;
    const context = {
      fillStyle: "",
      fillRect: vi.fn(),
      fillText: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
    };
    const maze = new Maze();
    const renderer = new Renderer();
    const state = { maze, pacman: maze.pacmanStart() };

    // WHEN
    for (let frame = 0; frame < 60; frame++) {
      renderer.drawFrame(state, context);
    }

    // THEN
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
