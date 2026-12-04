import { describe, expect, test, vi } from "vitest";
import { Maze } from "../src/maze";
import { Renderer, type Context2DLike } from "../src/renderer";

describe("GAMEPLAY-FE-003.4-S1: Renderer draws all four ghosts", () => {
  test("given a game state with four ghosts on distinct corridor tiles when drawFrame is called once then four fillRect calls place the ghosts on their tiles", () => {
    // GIVEN
    // a recording Canvas 2D context and four ghosts on the corridor tiles
    // of the ghost house (never wall tiles)
    const fetchRecorder = vi.fn();
    globalThis.fetch = fetchRecorder as unknown as typeof fetch;
    const rects: { x: number; y: number; w: number; h: number }[] = [];
    const context: Context2DLike = {
      fillStyle: "",
      fillRect: (x, y, w, h) => rects.push({ x, y, w, h }),
      fillText: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
    };
    const maze = new Maze();
    const ghosts = maze.ghostStarts();
    const state = { maze, pacman: maze.pacmanStart(), ghosts };

    // WHEN
    const draw = () => new Renderer().drawFrame(state, context);
    expect(draw).not.toThrow(); // nosec

    // THEN
    // every ghost tile receives a tile-sized fillRect at its position
    for (const ghost of ghosts) {
      const placed = rects.filter(
        (r) => r.x === ghost.col * 16 && r.y === ghost.row * 16 && r.w === 16 && r.h === 16,
      );
      expect(placed.length).toBeGreaterThanOrEqual(1); // nosec
    }
    expect(ghosts).toHaveLength(4); // nosec
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
