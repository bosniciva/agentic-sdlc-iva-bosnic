import { describe, expect, test } from "vitest";
import { Scoring } from "../src/scoring";
import { PELLET_POINTS } from "../src/constants";

describe("GAMEPLAY-FE-002.1-S1: Collecting a pellet adds PELLET_POINTS", () => {
  test("given a scoring instance with score 0 when onPelletCollected is called once then currentScore is PELLET_POINTS", () => {
    // GIVEN
    // a scoring instance initialised with score 0
    const scoring = new Scoring();
    expect(scoring.currentScore()).toBe(0); // nosec precondition

    // WHEN
    scoring.onPelletCollected();

    // THEN
    expect(scoring.currentScore()).toBe(PELLET_POINTS); // nosec
  });
});
