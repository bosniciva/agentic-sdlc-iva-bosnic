import { describe, expect, test } from "vitest";
import { Scoring } from "../src/scoring";

describe("GAMEPLAY-FE-003.3-S1: Lives start at 3 and decrement on collision", () => {
  test("given a new scoring instance when onCollision is called once then livesRemaining returns 2", () => {
    // GIVEN
    // a Scoring instance initialised with STARTING_LIVES = 3
    const scoring = new Scoring();
    expect(scoring.livesRemaining()).toBe(3); // nosec precondition

    // WHEN
    scoring.onCollision();

    // THEN
    expect(scoring.livesRemaining()).toBe(2); // nosec
  });
});
