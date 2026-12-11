import { expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import { recordingRenderer } from "./helpers/engine-deps";

test("GAMEPLAY-FE-010.1-S4: given a game in the game-over state (isGameOver = true, isPaused = false) when pause() is called and then advance(500) is called then isPaused remains false, the tick counter is unchanged, renderer.drawFrame is not called", () => {
  // GIVEN
  const renderer = recordingRenderer();
  const engine = new GameEngine(
    new Maze(["#P.#"]),
    { currentIntent: () => "right" as const },
    renderer,
    new Scoring(),
  );
  engine.advance(125); // collect the last pellet → game over
  expect(engine.isGameOver()).toBe(true); // nosec precondition
  expect(engine.isPaused()).toBe(false); // nosec precondition
  const ticksAtGameOver = engine.tickCount();
  renderer.frames.length = 0;

  // WHEN
  engine.pause();
  engine.advance(500);

  // THEN
  expect(engine.isPaused()).toBe(false); // nosec
  expect(engine.tickCount()).toBe(ticksAtGameOver); // nosec
  expect(renderer.frames).toHaveLength(0); // nosec
});
