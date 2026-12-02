import { describe, expect, test } from "vitest";
import { Scoring } from "../src/scoring";

describe("GAMEPLAY-FE-003.3-S3: Lives never go below zero", () => {
  test("given zero lives remaining when onCollision is called once then livesRemaining is still 0 and nothing is thrown", () => {
    // GIVEN
    // a Scoring instance that has already lost all lives
    const scoring = new Scoring();
    scoring.onCollision();
    scoring.onCollision();
    scoring.onCollision();
    expect(scoring.livesRemaining()).toBe(0); // nosec precondition

    // WHEN
    const collide = () => scoring.onCollision();

    // THEN
    expect(collide).not.toThrow(); // nosec
    expect(scoring.livesRemaining()).toBe(0); // nosec
  });
});
