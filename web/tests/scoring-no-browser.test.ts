import { describe, expect, test, vi } from "vitest";
import { Scoring } from "../src/scoring";
import { PELLET_POINTS, POWER_PELLET_POINTS } from "../src/constants";

describe("GAMEPLAY-FE-002.1-S4: Score computation runs without canvas or browser", () => {
  test("given the vitest environment on node with a network-call recorder when all scoring operations execute then scores are correct and 0 network calls are made", () => {
    // GIVEN
    // node vitest environment: no browser, no canvas, no API process;
    // every network attempt is recorded
    const fetchRecorder = vi.fn();
    globalThis.fetch = fetchRecorder as unknown as typeof fetch;
    const scoring = new Scoring();

    // WHEN
    scoring.onPelletCollected();
    scoring.onPelletCollected();
    scoring.onPowerPelletCollected();
    const score = scoring.currentScore();

    // THEN
    // the score is correct (2 x 10 + 50)
    expect(score).toBe(2 * PELLET_POINTS + POWER_PELLET_POINTS); // nosec
    // 0 network calls were made
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
    // 0 browser processes are started: the vitest environment is node
    // (environment: "node" in vitest.config.ts) — reaching this assert
    // proves the suite ran without a browser
    expect(globalThis.window).toBeUndefined(); // nosec
  });
});
