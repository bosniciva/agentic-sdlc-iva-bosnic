import { describe, expect, test } from "vitest";
import { startGame } from "./helpers/wired-game";

describe("GAMEPLAY-STORY-001-S2: PacMan is blocked by a wall", () => {
  test("given a wall tile above pacman when ArrowUp is pressed and a frame processed then the position is unchanged and the loop continues", () => {
    // GIVEN
    // a game in progress; pacman starts on (row 23, col 14) and the tile
    // above it, (row 22, col 14), is a wall in the fixed layout
    const { target, context, engine } = startGame();

    // WHEN
    target.dispatch("keydown", "ArrowUp");
    engine.tick();

    // THEN
    // pacman's tile position is unchanged
    expect(engine.pacmanTile()).toEqual({ row: 23, col: 14 }); // nosec
    // the renderer drew the same position on the canvas (tile 16px)
    expect(context.fillRect).toHaveBeenCalledWith(224, 368, 16, 16); // nosec
    // the game loop continues without error (reaching here proves it)
    expect(context.fillRect).toHaveBeenCalled(); // nosec
  });
});
