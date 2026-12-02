import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import { fakeInput } from "./helpers/engine-deps";

// A maze with one pellet so the game ends when it is collected.
const ONE_PELLET = ["#P.#"];

describe("GAMEPLAY-FE-005.2-S2: play time is floor(frames / 60)", () => {
  test("given a game that ends on frame 300 when handoff fires then play time is 5 seconds", () => {
    // GIVEN
    // engine ends when PacMan collects the pellet; we drive it to frame 300
    let goRight = false;
    const maze = new Maze(ONE_PELLET);
    const scoring = new Scoring();
    const handoff = { receiveFinalScore: vi.fn() };
    const engine = new GameEngine(
      maze,
      { currentIntent: () => (goRight ? ("right" as const) : null) },
      { drawFrame: () => {} },
      scoring,
      undefined,
      handoff,
    );

    // tick 299 times without collecting
    for (let i = 0; i < 299; i++) engine.tick();
    expect(handoff.receiveFinalScore).not.toHaveBeenCalled(); // nosec precondition

    // WHEN — frame 300 collects the pellet
    goRight = true;
    engine.tick();

    // THEN — play time = floor(300/60) = 5
    expect(handoff.receiveFinalScore).toHaveBeenCalledWith(10, 5); // nosec
  });
});

describe("GAMEPLAY-FE-005.2-S3: sub-second game gives play time 0", () => {
  test("given a game that ends on frame 59 when handoff fires then play time is 0 seconds", () => {
    // GIVEN
    let goRight = false;
    const maze = new Maze(ONE_PELLET);
    const scoring = new Scoring();
    const handoff = { receiveFinalScore: vi.fn() };
    const engine = new GameEngine(
      maze,
      { currentIntent: () => (goRight ? ("right" as const) : null) },
      { drawFrame: () => {} },
      scoring,
      undefined,
      handoff,
    );

    // tick 58 times without collecting
    for (let i = 0; i < 58; i++) engine.tick();

    // WHEN — frame 59 collects the pellet
    goRight = true;
    engine.tick();

    // THEN — play time = floor(59/60) = 0
    expect(handoff.receiveFinalScore).toHaveBeenCalledWith(10, 0); // nosec
  });
});
