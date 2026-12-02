import { describe, expect, test } from "vitest";
import { Scoring } from "../src/scoring";

describe("GAMEPLAY-FE-003.3-S2: Reaching zero lives reports game over", () => {
  test("given one life remaining when onCollision is called once then livesRemaining is 0 and isGameOver is true", () => {
    // GIVEN
    // a Scoring instance with exactly one life left
    const scoring = new Scoring();
    scoring.onCollision();
    scoring.onCollision();
    expect(scoring.livesRemaining()).toBe(1); // nosec precondition
    expect(scoring.isGameOver()).toBe(false); // nosec precondition

    // WHEN
    scoring.onCollision();

    // THEN
    expect(scoring.livesRemaining()).toBe(0); // nosec
    expect(scoring.isGameOver()).toBe(true); // nosec
  });
});
