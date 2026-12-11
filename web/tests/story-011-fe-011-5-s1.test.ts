import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { mutableIntentSource } from "./helpers/mutable-intent";

describe("GAMEPLAY-FE-011.5-S1: GameState.pacmanDirection and tickCounter are filled by GameEngine", () => {
  test("GAMEPLAY-FE-011.5-S1: given an in-progress engine whose input handler accepted left on the previous tick when advance 125ms runs one tick then pacmanDirection is left and tickCounter increases by one", () => {
    // GIVEN
    const maze = new Maze();
    const intents = mutableIntentSource(null);
    const drawFrame = vi.fn();
    const engine = new GameEngine(
      maze,
      intents.source,
      { drawFrame },
      undefined,
      undefined,
    );

    // GIVEN — input handler accepted an ArrowLeft intent on the previous tick
    intents.set("left");
    engine.advance(125);
    const previousTickCount = engine.getState().tickCounter;

    // WHEN — one more tick
    engine.advance(125);

    // THEN
    expect(engine.getState().pacmanDirection).toBe("left"); // nosec B101
    expect(engine.getState().tickCounter).toBe(previousTickCount + 1); // nosec B101
  });
});
