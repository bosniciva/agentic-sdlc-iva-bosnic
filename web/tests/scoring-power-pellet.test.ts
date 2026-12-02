import { describe, expect, test } from "vitest";
import { Scoring } from "../src/scoring";
import { POWER_PELLET_POINTS } from "../src/constants";

describe("GAMEPLAY-FE-002.1-S3: Collecting a power pellet adds POWER_PELLET_POINTS", () => {
  test("given a scoring instance with score 0 when onPowerPelletCollected is called once then currentScore is POWER_PELLET_POINTS", () => {
    // GIVEN
    const scoring = new Scoring();

    // WHEN
    scoring.onPowerPelletCollected();

    // THEN
    expect(scoring.currentScore()).toBe(POWER_PELLET_POINTS); // nosec
  });
});
