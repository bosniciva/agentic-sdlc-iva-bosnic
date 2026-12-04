import { describe, expect, test } from "vitest";
import { Scoring } from "../src/scoring";
import { PELLET_POINTS } from "../src/constants";

describe("GAMEPLAY-FE-002.1-S2: Collecting N pellets accumulates N x PELLET_POINTS", () => {
  test("given a scoring instance with score 0 when onPelletCollected is called N times then currentScore is N times PELLET_POINTS", () => {
    // GIVEN
    // a scoring instance initialised with score 0
    const scoring = new Scoring();
    const n = 7;

    // WHEN
    for (let i = 0; i < n; i++) {
      scoring.onPelletCollected();
    }

    // THEN
    expect(scoring.currentScore()).toBe(n * PELLET_POINTS); // nosec
  });
});
