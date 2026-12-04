/**
 * Bug: ghosts stay blue in the browser after the vulnerability window ends.
 *
 * The existing engine-vuln-window.test.ts checks ghostAI.isVulnerableByIndex
 * directly, which is correct after endVulnerable().  The browser renders via
 * ghostStates in the GameState passed to drawFrame.  This test captures the
 * ghostStates that drawFrame actually receives at frame VULNERABLE_TICKS (vulnerable) and
 * frame VULNERABLE_TICKS + 1 (should be non-vulnerable).
 */
import { describe, expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { GhostAI } from "../src/ghost-ai";
import { Scoring } from "../src/scoring";
import type { GameState } from "../src/renderer";
import { VULNERABLE_TICKS } from "../src/constants";

// Row: # P o . . . # G G G G # — the wall keeps ghosts from being eaten,
// which would otherwise clear an individual ghost's vulnerable flag early.
const LAYOUT = ["#Po...#GGGG#"];

describe("bug: ghostStates.vulnerable in drawFrame after window expires", () => {
  test("GAMEPLAY-FE-007.4: given power pellet on frame 1 when frame VULNERABLE_TICKS runs then drawFrame sees vulnerable=true; when frame VULNERABLE_TICKS + 1 runs then drawFrame sees vulnerable=false for all ghosts", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const scoring = new Scoring();
    let engine: GameEngine;
    const ghostAI = new GhostAI(maze, () => engine.pacmanTile());

    let lastState: GameState | undefined;
    engine = new GameEngine(
      maze,
      { currentIntent: () => "right" as const },
      { drawFrame: (state: GameState) => { lastState = state; } },
      scoring,
      ghostAI,
    );

    // tick 1 — power pellet collected, ghosts become vulnerable
    engine.tick();
    expect(ghostAI.isVulnerableByIndex(0)).toBe(true); // nosec precondition

    // ticks 2..VULNERABLE_TICKS
    for (let i = 2; i <= VULNERABLE_TICKS; i++) engine.tick();

    // THEN — at frame VULNERABLE_TICKS drawFrame received vulnerable=true for every ghost
    const ghostCount = maze.ghostStarts().length;
    expect(lastState!.ghostStates).toBeDefined(); // nosec B101
    for (let i = 0; i < ghostCount; i++) {
      expect(lastState!.ghostStates![i]!.vulnerable).toBe(true); // nosec B101
    }

    // WHEN — frame VULNERABLE_TICKS + 1 runs
    engine.tick();

    // THEN — drawFrame now receives vulnerable=false for every ghost
    for (let i = 0; i < ghostCount; i++) {
      expect(lastState!.ghostStates![i]!.vulnerable).toBe(false); // nosec B101
    }
  });
});
