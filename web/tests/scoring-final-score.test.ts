import { describe, expect, test } from "vitest";
import { Scoring } from "../src/scoring";

describe("GAMEPLAY-FE-005.2-S1: finalScore is frozen after game over", () => {
  test("given scoring with score 500 and isGameOver true when onPelletCollected is called twice then finalScore still returns 500", () => {
    // GIVEN
    // a Scoring instance at game over (no lives left), score 500
    const scoring = new Scoring();
    // accumulate 50 pellets to get 500
    for (let i = 0; i < 50; i++) scoring.onPelletCollected();
    expect(scoring.currentScore()).toBe(500); // nosec precondition
    scoring.onCollision();
    scoring.onCollision();
    scoring.onCollision(); // lives hit 0 → game over
    expect(scoring.isGameOver()).toBe(true); // nosec precondition

    // WHEN
    scoring.onPelletCollected();
    scoring.onPelletCollected();

    // THEN
    expect(scoring.finalScore()).toBe(500); // nosec
  });
});
