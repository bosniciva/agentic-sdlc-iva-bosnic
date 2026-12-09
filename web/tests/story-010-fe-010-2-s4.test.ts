import { expect, test, vi } from "vitest";
import { InputHandler } from "../src/input-handler";
import { fakeTarget } from "./helpers/fake-target";

test("GAMEPLAY-FE-010.2-S4: given a GameEngine spy with isGameOver = true when a keydown event for key 'p' is dispatched then neither engine.pause() nor engine.resume() has been called", () => {
  // GIVEN
  const engine = {
    pause: vi.fn(),
    resume: vi.fn(),
    isPaused: false,
    isGameOver: true,
  };
  const target = fakeTarget();
  const handler = new InputHandler(target, engine); // listening for keyboard events
  void handler;

  // WHEN
  target.dispatch("keydown", "p");

  // THEN
  expect(engine.pause).not.toHaveBeenCalled(); // nosec
  expect(engine.resume).not.toHaveBeenCalled(); // nosec
});
