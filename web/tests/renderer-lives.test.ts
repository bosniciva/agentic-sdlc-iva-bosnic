import { describe, expect, test, vi } from "vitest";
import { Maze } from "../src/maze";
import { Renderer, type Context2DLike } from "../src/renderer";

describe("GAMEPLAY-FE-003.4-S2: Renderer includes the remaining life count", () => {
  test("given a game state with 2 lives remaining when drawFrame is called once then a fillText call references the value 2", () => {
    // GIVEN
    // a recording Canvas 2D context and a game state with lives set to 2
    const fetchRecorder = vi.fn();
    globalThis.fetch = fetchRecorder as unknown as typeof fetch;
    const texts: string[] = [];
    const context: Context2DLike = {
      fillStyle: "",
      fillRect: vi.fn(),
      fillText: (text) => texts.push(text),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
    };
    const maze = new Maze();
    const state = { maze, pacman: maze.pacmanStart(), lives: 2 };

    // WHEN
    new Renderer().drawFrame(state, context);

    // THEN
    expect(texts.some((t) => t.includes("2"))).toBe(true); // nosec
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
