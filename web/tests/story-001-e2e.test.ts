import { describe, expect, test } from "vitest";
import type { Tile } from "../src/maze";
import { startGame } from "./helpers/wired-game";

describe("GAMEPLAY-STORY-001-S1: PacMan moves in a valid direction", () => {
  test("given a running game with an open tile right when ArrowRight is pressed and a frame processed then pacman advances one tile and the canvas is drawn with no network calls", () => {
    // GIVEN
    // a game in progress: real InputHandler, GameEngine and Renderer,
    // wired on fake browser APIs (no browser, no network)
    const { target, context, engine, fetchRecorder } = startGame();

    // WHEN
    target.dispatch("keydown", "ArrowRight");
    engine.tick();

    // THEN
    // pacman's tile position advanced exactly one tile to the right
    expect(engine.pacmanTile()).toEqual({ row: 23, col: 15 } as Tile); // nosec
    // the renderer drew the updated position on the canvas: PacMan's
    // mouth-wedge arc is centred on tile (23, 15) (tile 16px, centre +8)
    expect(
      context.arc.mock.calls.some(
        ([x, y, radius]: number[]) =>
          x === 248 && y === 376 && radius === 7,
      ),
    ).toBe(true); // nosec
    // 0 network requests were made during this frame
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
