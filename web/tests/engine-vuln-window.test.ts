import { describe, expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { GhostAI } from "../src/ghost-ai";
import { Scoring } from "../src/scoring";
import { fakeInput } from "./helpers/engine-deps";
import { VULNERABLE_TICKS } from "../src/constants";

// Layout: wall | PacMan | power-pellet | corridor | wall | four ghosts | wall.
// PacMan moves right onto the power pellet on tick 1, then keeps moving.
// The wall at column 6 keeps PacMan and the ghosts apart, so the window test
// cannot be disturbed by a ghost being eaten (which clears vulnerability).
// Row: # P o . . . # G G G G #
const LAYOUT = ["#Po...#GGGG#"];

describe("GAMEPLAY-FE-004.2-S2: vulnerability window ends at tick VULNERABLE_TICKS + 1", () => {
  test("given power pellet collected on frame 1 when frame VULNERABLE_TICKS runs then ghosts still vulnerable; when frame VULNERABLE_TICKS + 1 runs then all ghosts non-vulnerable", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const scoring = new Scoring();
    let engine: GameEngine;
    const ghostAI = new GhostAI(maze, () => engine.pacmanTile());
    engine = new GameEngine(
      maze,
      fakeInput("right"),
      { drawFrame: () => {} },
      scoring,
      ghostAI,
    );

    // tick 1 — PacMan collects the power pellet, ghosts become vulnerable
    engine.tick();
    const ghostStarts = maze.ghostStarts();
    expect(ghostAI.isVulnerable(ghostStarts[0])).toBe(true); // nosec precondition

    // ticks 2..VULNERABLE_TICKS — still within the VULNERABLE_TICKS-tick window
    for (let i = 2; i <= VULNERABLE_TICKS; i++) engine.tick();

    // THEN — at frame VULNERABLE_TICKS ghosts are still vulnerable
    expect(ghostAI.isVulnerable(ghostStarts[0])).toBe(true); // nosec B101

    // WHEN — frame VULNERABLE_TICKS + 1 runs
    engine.tick();

    // THEN — all ghosts are no longer vulnerable
    for (const gs of ghostStarts) {
      expect(ghostAI.isVulnerable(gs)).toBe(false); // nosec B101
    }
  });
});
