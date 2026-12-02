import { describe, expect, test, vi } from "vitest";
import { Maze, type Tile } from "../src/maze";
import { InputHandler } from "../src/input-handler";
import { GameEngine } from "../src/game-engine";
import { Renderer } from "../src/renderer";
import { fakeTarget } from "./helpers/fake-target";

describe("GAMEPLAY-STORY-001-S1: PacMan moves in a valid direction", () => {
  test("given a running game with an open tile right when ArrowRight is pressed and a frame processed then pacman advances one tile and the canvas is drawn with no network calls", () => {
    // GIVEN
    // a game in progress: real InputHandler (on a fake key target),
    // real GameEngine, real Renderer on a fake canvas context
    const target = fakeTarget();
    const input = new InputHandler(target);
    const maze = new Maze();
    const context = {
      fillStyle: "",
      fillRect: vi.fn(),
      fillText: vi.fn(),
    };
    const renderer = new Renderer();
    const engine = new GameEngine(maze, input, {
      drawFrame: (state) => renderer.drawFrame(state, context),
    });
    const fetchRecorder = vi.fn();
    globalThis.fetch = fetchRecorder as unknown as typeof fetch;

    // WHEN
    target.dispatch("keydown", "ArrowRight");
    engine.tick();

    // THEN
    // pacman's tile position advanced exactly one tile to the right
    expect(engine.pacmanTile()).toEqual({ row: 23, col: 15 } as Tile); // nosec
    // the renderer drew the updated position on the canvas (tile 16px)
    expect(context.fillRect).toHaveBeenCalledWith(240, 368, 16, 16); // nosec
    // 0 network requests were made during this frame
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
