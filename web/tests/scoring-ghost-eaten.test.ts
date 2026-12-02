import { describe, expect, test } from "vitest";
import { Scoring } from "../src/scoring";
import { GHOST_EAT_POINTS, POWER_PELLET_POINTS } from "../src/constants";

describe("GAMEPLAY-FE-004.3-S1: eating a vulnerable ghost adds 200 points, no life lost", () => {
  test("given scoring with score 150 and 3 lives when onGhostEaten is called once then score is 350 and lives are still 3", () => {
    // GIVEN
    // 150 = POWER_PELLET_POINTS(50) + 10 × PELLET_POINTS(10)
    const scoring = new Scoring();
    scoring.onPowerPelletCollected();                       // +50 → 50
    for (let i = 0; i < 10; i++) scoring.onPelletCollected(); // +100 → 150
    expect(scoring.currentScore()).toBe(150); // nosec precondition
    expect(scoring.livesRemaining()).toBe(3); // nosec precondition

    // WHEN
    scoring.onGhostEaten();

    // THEN
    expect(scoring.currentScore()).toBe(150 + GHOST_EAT_POINTS); // nosec B101
    expect(scoring.currentScore()).toBe(350);                     // nosec B101
    expect(scoring.livesRemaining()).toBe(3);                     // nosec B101
  });
});
