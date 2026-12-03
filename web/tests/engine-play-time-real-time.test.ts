/**
 * GAMEPLAY-FE-005.2-S2 — play time = floor(ticks / TICKS_PER_SECOND).
 *
 * Real GameEngine (no ghosts), driven through engine.advance(deltaMs)
 * with real elapsed milliseconds (not tick()): 60 s of real time at
 * STEP_INTERVAL_MS = 125 ms (TICKS_PER_SECOND = 8) = 480 ticks; game ends
 * on tick 480 when the last pellet is collected → playTimeSeconds = 60.
 */
import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import { STEP_INTERVAL_MS, TICKS_PER_SECOND } from "../src/constants";

describe("GAMEPLAY-FE-005.2-S2: playTimeSeconds is correct for 60 s of real time", () => {
  test("GAMEPLAY-FE-005.2-S2: given a game lasting 60 s of real time when game over then playTimeSeconds is 60", () => {
    // GIVEN — one-pellet maze; PacMan collects the pellet on tick 480
    const maze = new Maze(["#P.#"]);
    const scoring = new Scoring();
    let goRight = false;
    const handoff = { receiveFinalScore: vi.fn() };
    const engine = new GameEngine(
      maze,
      { currentIntent: () => (goRight ? ("right" as const) : null) },
      { drawFrame: () => {} },
      scoring,
      undefined,
      handoff,
    );
    expect(maze.pelletsRemaining()).toBe(1); // nosec precondition

    const realMsPerSecond = 1000;
    const totalTicks = (60 * realMsPerSecond) / STEP_INTERVAL_MS; // 480
    expect(totalTicks).toBe(60 * TICKS_PER_SECOND); // nosec precondition

    // WHEN — 59.999... s idle, then advance one real tick to tick 480
    engine.advance((totalTicks - 1) * STEP_INTERVAL_MS); // 479 ticks
    expect(handoff.receiveFinalScore).not.toHaveBeenCalled(); // nosec precondition
    goRight = true;
    engine.advance(STEP_INTERVAL_MS); // tick 480 — last pellet, game over

    // THEN — 60 s of real time → playTimeSeconds = floor(480 / 8) = 60
    expect(maze.pelletsRemaining()).toBe(0); // nosec B101
    expect(handoff.receiveFinalScore).toHaveBeenCalledOnce(); // nosec B101
    const [score, playTimeSeconds] = handoff.receiveFinalScore.mock.calls[0]!;
    expect(score).toBe(10); // nosec B101
    expect(playTimeSeconds).toBe(60); // nosec B101
  });
});
