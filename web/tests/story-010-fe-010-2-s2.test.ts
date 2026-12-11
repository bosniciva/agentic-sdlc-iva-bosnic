import { expect, test, vi } from "vitest";
import { InputHandler } from "../src/input-handler";
import { fakeTarget } from "./helpers/fake-target";

test("GAMEPLAY-FE-010.2-S2: given a GameEngine spy with isPaused = true and isGameOver = false when a keydown event for key 'p' (or 'P') is dispatched then engine.resume() has been called exactly once and engine.pause() has not been called", () => {
  // GIVEN
  const engine = {
    pause: vi.fn(),
    resume: vi.fn(),
    isPaused: true,
    isGameOver: false,
  };
  const target = fakeTarget();
  const handler = new InputHandler(target, engine); // listening for keyboard events
  void handler;

  // WHEN
  target.dispatch("keydown", "P");

  // THEN
  expect(engine.resume).toHaveBeenCalledOnce(); // nosec
  expect(engine.pause).not.toHaveBeenCalled(); // nosec
});
