import { describe, expect, test } from "vitest";
import { startGame } from "./helpers/wired-game";

describe("GAMEPLAY-STORY-001-S3: An unsupported key is ignored", () => {
  test("given movement intent right when the z key is pressed and a frame processed then the intent stays right and the position matches that intent", () => {
    // GIVEN
    // a game in progress; pacman's last movement intent was "right"
    const { target, engine } = startGame();
    target.dispatch("keydown", "ArrowRight");

    // WHEN
    // the player presses a key the Input Handler does not map
    target.dispatch("keydown", "z");
    engine.tick();

    // THEN
    // the intent remains "right", so the position is exactly what the
    // current intent would produce: one tile right of the start
    expect(engine.pacmanTile()).toEqual({ row: 23, col: 15 }); // nosec
    // no error was thrown and the game loop continues (reaching here)
    expect(engine.pacmanTile().row).toBe(23); // nosec
  });
});
