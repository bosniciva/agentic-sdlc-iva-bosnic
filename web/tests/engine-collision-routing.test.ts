/**
 * GAMEPLAY-FE-004.3-S2: Engine routes the two collision outcomes.
 *
 * Uses a stub GhostSource so we control exactly which ghost tile is
 * returned and what vulnerability state is reported — this tests only
 * the engine's routing logic, not GhostAI flee/chase internals.
 *
 * Part A: vulnerable ghost → eat (score +200, ghost to start, no life lost).
 * Part B: non-vulnerable ghost → life lost, all characters reset.
 */
import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import { fakeInput } from "./helpers/engine-deps";
import type { GhostSource } from "../src/game-engine";
import type { Tile } from "../src/maze";

// Minimal corridor: wall | PacMan | space (no pellet) | G | pellet | wall
// The trailing pellet keeps pelletsRemaining > 0 so game-over doesn't fire
// prematurely. PacMan moves right: tick1→col2, tick2→col3 (ghost tile).
const LAYOUT = ["#P G.#"];

describe("GAMEPLAY-FE-004.3-S2 part A: eating a vulnerable ghost adds score, no life lost", () => {
  test("given a stub GhostSource that reports ghost on PacMan's next tile and vulnerable=true when tick fires then onGhostEaten called, lives 3, ghost at start", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const scoring = new Scoring();
    const ghostStart = maze.ghostStarts()[0]; // { row:0, col:3 }

    // Stub GhostAI: ghost stays at its start tile each tick,
    // and reports itself as vulnerable.
    let ghostPos: Tile = { ...ghostStart };
    const stubAI: GhostSource = {
      nextMove: (_ghost, _i) => ghostPos,
      isVulnerableByIndex: (_i) => true,
      clearVulnerableByIndex: vi.fn(),
      makeVulnerable: vi.fn(),
      endVulnerable: vi.fn(),
      isVulnerable: (_t) => true,
    };

    const engine = new GameEngine(
      maze,
      fakeInput("right"),
      { drawFrame: () => {} },
      scoring,
      stubAI,
    );

    expect(scoring.livesRemaining()).toBe(3); // nosec precondition
    expect(scoring.currentScore()).toBe(0);   // nosec precondition

    // tick 1: PacMan moves to col 2 (empty corridor), no collision
    engine.tick();
    expect(engine.pacmanTile()).toEqual({ row: 0, col: 2 }); // nosec precondition

    // WHEN — tick 2: PacMan moves to col 3 — enters ghost's tile (col 3)
    engine.tick();

    // THEN — ghost eaten: score +200, lives unchanged
    expect(scoring.currentScore()).toBe(200); // nosec B101
    expect(scoring.livesRemaining()).toBe(3); // nosec B101
    // THEN — engine did NOT reset PacMan (he ate, not died)
    expect(engine.pacmanTile()).toEqual({ row: 0, col: 3 }); // nosec B101
    // THEN — clearVulnerableByIndex called for index 0
    expect(stubAI.clearVulnerableByIndex).toHaveBeenCalledWith(0); // nosec B101
  });
});

describe("GAMEPLAY-FE-004.3-S2 part B: colliding with a non-vulnerable ghost costs a life", () => {
  test("given a stub GhostSource that reports ghost on PacMan's next tile and vulnerable=false when tick fires then onCollision called, life lost, all reset", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const scoring = new Scoring();
    const ghostStart = maze.ghostStarts()[0]; // { row:0, col:3 }

    let ghostPos: Tile = { ...ghostStart };
    const stubAI: GhostSource = {
      nextMove: (_ghost, _i) => ghostPos,
      isVulnerableByIndex: (_i) => false,
      clearVulnerableByIndex: vi.fn(),
      makeVulnerable: vi.fn(),
      endVulnerable: vi.fn(),
      isVulnerable: (_t) => false,
    };

    const engine = new GameEngine(
      maze,
      fakeInput("right"),
      { drawFrame: () => {} },
      scoring,
      stubAI,
    );

    expect(scoring.livesRemaining()).toBe(3); // nosec precondition

    // tick 1: PacMan → col 2, no collision
    engine.tick();
    // WHEN — tick 2: PacMan → col 3, collides with non-vulnerable ghost
    engine.tick();

    // THEN — life lost, PacMan reset to start
    expect(scoring.livesRemaining()).toBe(2);              // nosec B101
    expect(engine.pacmanTile()).toEqual(maze.pacmanStart()); // nosec B101
    // THEN — clearVulnerableByIndex NOT called (non-vulnerable path)
    expect(stubAI.clearVulnerableByIndex).not.toHaveBeenCalled(); // nosec B101
  });
});
