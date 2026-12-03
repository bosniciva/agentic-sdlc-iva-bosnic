/**
 * GAMEPLAY-STORY-007-S1 — staggered ghost-box release in real time.
 *
 * Real GameEngine + real GhostAI, driven through engine.advance(deltaMs)
 * with real elapsed milliseconds (not tick()) on the real 31x28 maze.
 * Release delays are GHOST_RELEASE_TICKS = [0, 4, 8, 12] ticks
 * = [0, 0.5, 1, 1.5] s at TICKS_PER_SECOND = 8.
 * PacMan is pinned (no intent); the AI's PacMan target is far away so no
 * chase collision can disturb the release observation.
 */
import { describe, expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import {
  GHOST_RELEASE_TICKS,
  STEP_INTERVAL_MS,
  TICKS_PER_SECOND,
} from "../src/constants";

describe("GAMEPLAY-STORY-007-S1: release delays are 0 / 0.5 / 1 / 1.5 s in real time", () => {
  test("GAMEPLAY-STORY-007-S1: given a fresh game when advancing real time then each ghost first moves GHOST_RELEASE_TICKS[i] ticks after game start", () => {
    // GIVEN — real engine + real ghost AI on the real maze, no input
    const maze = new Maze();
    const scoring = new Scoring();
    const ghostAI = new GhostAI(maze, () => ({ row: 1, col: 26 }), () => null, () => 0);
    const engine = new GameEngine(
      maze,
      { currentIntent: () => null },
      { drawFrame: () => {} },
      scoring,
      ghostAI,
    );
    const starts = maze.ghostStarts();
    expect(starts).toHaveLength(4); // nosec precondition

    // Release schedule in real time: ticks × STEP_INTERVAL_MS = seconds
    expect(GHOST_RELEASE_TICKS).toEqual([0, 4, 8, 12]); // nosec precondition
    expect(GHOST_RELEASE_TICKS.map((t) => t / TICKS_PER_SECOND)).toEqual([0, 0.5, 1, 1.5]); // nosec precondition

    // ── WHEN: advance real time one tick at a time ──────────────────────────
    const firstMoveMs: (number | null)[] = [null, null, null, null];
    let elapsedMs = 0;
    const observeUntilMs = 12 * STEP_INTERVAL_MS + STEP_INTERVAL_MS;
    while (elapsedMs < observeUntilMs) {
      engine.advance(STEP_INTERVAL_MS);
      elapsedMs += STEP_INTERVAL_MS;
      const tiles = engine.ghostTiles();
      for (let i = 0; i < 4; i++) {
        const start = starts[i]!;
        const tile = tiles[i]!;
        if (firstMoveMs[i] === null && (tile.row !== start.row || tile.col !== start.col)) {
          firstMoveMs[i] = elapsedMs;
        }
      }
    }

    // THEN — ghost i first moves after its release delay; ghost 0 on the
    // first tick (no waiting), ghosts 1–3 exactly GHOST_RELEASE_TICKS[i]
    // ticks (0.5 s / 1 s / 1.5 s) after game start, spacing 0.5 s apart.
    expect(firstMoveMs).toEqual([
      STEP_INTERVAL_MS, // ghost 0: released at tick 0, moves on tick 1
      GHOST_RELEASE_TICKS[1]! * STEP_INTERVAL_MS, // ghost 1: +0.5 s
      GHOST_RELEASE_TICKS[2]! * STEP_INTERVAL_MS, // ghost 2: +1 s
      GHOST_RELEASE_TICKS[3]! * STEP_INTERVAL_MS, // ghost 3: +1.5 s
    ]); // nosec B101
  });
});
