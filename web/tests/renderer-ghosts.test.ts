import { describe, expect, test, vi } from "vitest";
import { Maze } from "../src/maze";
import { Renderer, type Context2DLike } from "../src/renderer";

describe("GAMEPLAY-FE-003.4-S1: Renderer draws all four ghosts", () => {
  test("given a game state with four ghosts on distinct corridor tiles when drawFrame is called once then four ghost bodies are placed on their tiles", () => {
    // GIVEN
    // a recording Canvas 2D context and four ghosts on the corridor tiles
    // of the ghost house (never wall tiles)
    const fetchRecorder = vi.fn();
    globalThis.fetch = fetchRecorder as unknown as typeof fetch;
    const arcs: [number, number, number, number, number][] = [];
    let fills = 0;
    const context: Context2DLike = {
      fillStyle: "",
      fillRect: vi.fn(),
      fillText: vi.fn(),
      beginPath: vi.fn(),
      arc: (x, y, radius, startAngle, endAngle) =>
        arcs.push([x, y, radius, startAngle, endAngle]),
      fill: () => {
        fills += 1;
      },
    };
    const maze = new Maze();
    const ghosts = maze.ghostStarts();
    const state = { maze, pacman: maze.pacmanStart(), ghosts };

    // WHEN
    const draw = () => new Renderer().drawFrame(state, context);
    expect(draw).not.toThrow(); // nosec

    // THEN
    // every ghost tile receives a rounded-top body at its position
    for (const ghost of ghosts) {
      const placed = arcs.filter(
        ([x, y, radius]) =>
          x === ghost.col * 16 + 8 &&
          y === ghost.row * 16 + 8 &&
          radius === 8,
      );
      expect(placed.length).toBeGreaterThanOrEqual(1); // nosec
    }
    expect(fills).toBeGreaterThanOrEqual(ghosts.length); // nosec
    expect(ghosts).toHaveLength(4); // nosec
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
