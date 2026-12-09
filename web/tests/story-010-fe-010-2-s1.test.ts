import { expect, test, vi } from "vitest";
import { InputHandler } from "../src/input-handler";
import { fakeTarget } from "./helpers/fake-target";

test("GAMEPLAY-FE-010.2-S1: given a GameEngine spy with isPaused = false and isGameOver = false when a keydown event for key 'p' (or 'P') is dispatched then engine.pause() has been called exactly once and engine.resume() has not been called", () => {
  // GIVEN
  const engine = {
    pause: vi.fn(),
    resume: vi.fn(),
    isPaused: false,
    isGameOver: false,
  };
  const target = fakeTarget();
  // Input Handler listening for keyboard events
  const handler = new InputHandler(target, engine);
  void handler;

  // WHEN
  target.dispatch("keydown", "p");

  // THEN
  expect(engine.pause).toHaveBeenCalledOnce(); // nosec
  expect(engine.resume).not.toHaveBeenCalled(); // nosec
});
