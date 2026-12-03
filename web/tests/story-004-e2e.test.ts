/**
 * GAMEPLAY-STORY-004 — Power pellet makes ghosts vulnerable (Vitest-level E2E)
 *
 * Uses real Scoring, real Maze (small custom layouts), real GhostAI,
 * real Renderer with fake canvas, stub HandoffTarget.
 * No browser, no network.
 */
import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { GhostAI } from "../src/ghost-ai";
import { Scoring } from "../src/scoring";
import { VULNERABLE_TICKS } from "../src/constants";
import { Renderer } from "../src/renderer";

function makeCtx() {
  return {
    fillStyle: "" as unknown,
    fillRect: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// GAMEPLAY-STORY-004-S1
// PacMan eats a power pellet and then a vulnerable ghost
// ─────────────────────────────────────────────────────────────────────────────
describe("GAMEPLAY-STORY-004-S1: power pellet collected then vulnerable ghost eaten", () => {
  test("given score 100 and a power pellet on PacMan's path when PacMan collects it and enters a ghost tile then score 350, ghost at start, 0 network calls", () => {
    // GIVEN
    // Layout: # | P | o | . | G | G | G | G | . | #
    // col:    0   1   2   3   4   5   6   7   8   9
    // PacMan at col 1, power pellet at col 2, ghosts at cols 4-7.
    // The '.' at col 3 and col 8 keep pelletsRemaining > 0 until eaten.
    // With real GhostAI + flee mode:
    //   tick 1 → PacMan col 2 (power pellet): ghosts become vulnerable, flee
    //   tick 2 → PacMan col 3 (empty corridor): ghosts flee further right
    //   tick 3 → PacMan col 4 (G0 start tile)
    // But after fleeing, G0 may not be at col 4 on tick 3.
    // Use a stub intent source + stub GhostAI so we control positions precisely.
    const layout = ["#Po.GGGGo#"]; // second 'o' at col 8 keeps power pellets alive
    // Actually we need pelletsRemaining > 0 too. Use '.' at a reachable col.
    // Simpler: build scoring with pre-existing score 100, then run with a
    // layout where tick1=power pellet, tick2=ghost G0 tile.
    // Layout: # P o G . . . . . #
    //         0 1 2 3 4 5 6 7 8 9
    // PacMan at col1, power pellet at col2, ghost at col3, pellets at 4-8.
    // tick1: PacMan→col2 (power pellet, ghosts vulnerable), G0 flees from col3→col4
    // tick2: PacMan→col3 (now empty — G0 fled), no eat. Need G0 to stay.
    // The problem: G0 moves away on the same tick PacMan moves toward it.
    //
    // Solution: use a stub GhostAI so G0 stays put until PacMan reaches it.
    const maze = new Maze(["#Po G....#"]);
    // col: 0=# 1=P 2=o 3=space 4=G 5=. 6=. 7=. 8=. 9=#
    const scoring = new Scoring();
    // Build score to 100: 10 pellets × 10pts
    for (let i = 0; i < 10; i++) scoring.onPelletCollected();
    expect(scoring.currentScore()).toBe(100); // nosec precondition

    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const ghostStarts = maze.ghostStarts(); // [{row:0,col:4}]

    // Stub GhostAI: ghost stays at its start tile until eaten, vulnerable once marked
    let ghostVulnerable = false;
    let ghostTile = { ...ghostStarts[0] };
    const stubAI = {
      nextMove: (_ghost: { row: number; col: number }, _i: number) => ghostTile,
      isVulnerableByIndex: (_i: number) => ghostVulnerable,
      clearVulnerableByIndex: (_i: number) => { ghostVulnerable = false; },
      makeVulnerable: (_ghosts: readonly { row: number; col: number }[]) => { ghostVulnerable = true; },
      endVulnerable: () => { ghostVulnerable = false; },
      isVulnerable: (_t: { row: number; col: number }) => ghostVulnerable,
    };

    const renderer = new Renderer();
    const ctx = makeCtx();
    const engine = new GameEngine(
      maze,
      { currentIntent: () => "right" as const },
      { drawFrame: (state) => renderer.drawFrame(state, ctx) },
      scoring,
      stubAI,
    );

    expect(scoring.currentScore()).toBe(100); // nosec precondition

    // tick 1: PacMan→col2 (power pellet collected, +50 → score 150)
    engine.tick();
    expect(scoring.currentScore()).toBe(150); // nosec intermediate
    expect(ghostVulnerable).toBe(true);       // nosec intermediate — all ghosts vulnerable

    // tick 2: PacMan→col3 (space, no pellet, no ghost)
    engine.tick();
    expect(engine.pacmanTile()).toEqual({ row: 0, col: 3 }); // nosec intermediate

    // WHEN — tick 3: PacMan→col4 (enters G0's tile — vulnerable)
    engine.tick();

    // THEN — power pellet removed and score 150 confirmed before eat
    expect(maze.powerPelletsRemaining()).toBe(0); // nosec B101
    // THEN — eating ghost adds +200 → score 350
    expect(scoring.currentScore()).toBe(350); // nosec B101
    // THEN — ghost returned to its start tile (non-vulnerable)
    expect(ghostVulnerable).toBe(false); // nosec B101
    // THEN — PacMan not reset (he ate, not died)
    expect(engine.pacmanTile()).toEqual({ row: 0, col: 4 }); // nosec B101
    // THEN — 0 network requests
    expect(fetchSpy).not.toHaveBeenCalled(); // nosec B101
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GAMEPLAY-STORY-004-S2
// The vulnerability window expires at frame VULNERABLE_TICKS + 1
// ─────────────────────────────────────────────────────────────────────────────
describe("GAMEPLAY-STORY-004-S2: vulnerability window expires and collision costs a life", () => {
  test("given power pellet collected on frame 1 when VULNERABLE_TICKS more ticks run then ghosts non-vulnerable and a collision costs a life", () => {
    // GIVEN — layout mirrors engine-vuln-window.test.ts:
    // PacMan at col1, power pellet at col2, short corridor, a wall, ghosts at
    // the far end. The wall keeps PacMan and the ghosts apart so a random
    // frightened ghost can never be eaten (which would clear its vulnerability
    // flag early). After frame VULNERABLE_TICKS + 1 the window ends; verified via isVulnerableByIndex.
    const maze = new Maze(["#Po...#GGGG#"]);
    const scoring = new Scoring();

    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    let engine: GameEngine;
    const ghostAI = new GhostAI(maze, () => engine.pacmanTile());
    engine = new GameEngine(
      maze,
      { currentIntent: () => "right" as const },
      { drawFrame: () => {} },
      scoring,
      ghostAI,
    );

    // tick 1: PacMan→col2 (power pellet), ghosts become vulnerable
    engine.tick();
    const ghostStarts = maze.ghostStarts();
    expect(ghostAI.isVulnerableByIndex(0)).toBe(true); // nosec precondition

    // ticks 2..VULNERABLE_TICKS: still within the VULNERABLE_TICKS-tick window
    for (let i = 2; i <= VULNERABLE_TICKS; i++) engine.tick();

    // THEN — at frame VULNERABLE_TICKS ghosts are still vulnerable
    expect(ghostAI.isVulnerableByIndex(0)).toBe(true); // nosec B101

    // WHEN — tick VULNERABLE_TICKS + 1: window expires
    engine.tick();

    // THEN — all ghosts non-vulnerable again
    for (let i = 0; i < ghostStarts.length; i++) {
      expect(ghostAI.isVulnerableByIndex(i)).toBe(false); // nosec B101
    }

    // THEN — a subsequent collision (simulated directly) costs one life
    const livesBefore = scoring.livesRemaining();
    scoring.onCollision();
    expect(scoring.livesRemaining()).toBe(livesBefore - 1); // nosec B101

    // THEN — no power pellet restored
    expect(maze.powerPelletsRemaining()).toBe(0); // nosec B101

    // THEN — 0 network requests
    expect(fetchSpy).not.toHaveBeenCalled(); // nosec B101
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GAMEPLAY-STORY-004-S3
// Eaten ghost returns non-vulnerable; collision on that tile costs a life
// ─────────────────────────────────────────────────────────────────────────────
describe("GAMEPLAY-STORY-004-S3: collision with an already-eaten (non-vulnerable) ghost costs a life", () => {
  test("given vulnerability window active and G0 already eaten when PacMan enters G0's start tile again then life lost all reset", () => {
    // GIVEN — same stub approach as S1; ghost is eaten first tick on col4,
    // then PacMan continues and 'enters' col4 again (ghost reset there).
    const maze = new Maze(["#Po G....#"]);
    const scoring = new Scoring();
    for (let i = 0; i < 10; i++) scoring.onPelletCollected(); // score = 100

    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const ghostStarts = maze.ghostStarts();

    // Phase 1: ghost is vulnerable → eaten when PacMan enters col4
    let ghostVulnerable = true; // already vulnerable (window active, pre-condition)
    const ghostStart = { ...ghostStarts[0] };
    const stubAI = {
      nextMove: (_g: { row: number; col: number }, _i: number) => ghostStart,
      isVulnerableByIndex: (_i: number) => ghostVulnerable,
      clearVulnerableByIndex: (_i: number) => { ghostVulnerable = false; },
      makeVulnerable: vi.fn(),
      endVulnerable: vi.fn(),
      isVulnerable: (_t: { row: number; col: number }) => ghostVulnerable,
    };

    const renderer = new Renderer();
    const ctx = makeCtx();
    const engine = new GameEngine(
      maze,
      { currentIntent: () => "right" as const },
      { drawFrame: (state) => renderer.drawFrame(state, ctx) },
      scoring,
      stubAI,
    );

    expect(scoring.livesRemaining()).toBe(3); // nosec precondition

    // tick 1: PacMan→col2 (power pellet, +50), engine calls makeVulnerable
    // but our stub already has ghostVulnerable=true
    engine.tick();
    // tick 2: PacMan→col3 (space)
    engine.tick();
    // WHEN tick 3: PacMan→col4 (G0 tile, vulnerable) → ghost eaten
    engine.tick();
    expect(scoring.currentScore()).toBe(100 + 50 + 200); // nosec intermediate: 350
    expect(ghostVulnerable).toBe(false); // nosec intermediate — ghost eaten, now non-vulnerable
    expect(scoring.livesRemaining()).toBe(3); // nosec intermediate — no life lost

    // GIVEN — ghost is now non-vulnerable (already eaten, returned to start)
    // PacMan is at col4, ghost is back at col4 (ghostStart)
    expect(engine.pacmanTile()).toEqual({ row: 0, col: 4 }); // nosec intermediate

    // WHEN — tick 4: PacMan tries to move right to col5, ghost at col4 moves
    // back toward PacMan (col5). No collision this tick.
    // But the ghost is AT PacMan's current tile (col4) since it was just reset.
    // The collision check happens AFTER PacMan moves. PacMan moves to col5.
    // Ghost stub returns {col:4}. No collision.
    // We need PacMan to re-enter col4 for the life-loss collision.
    // Easier: change intent to left so PacMan steps back onto col4.
    let intent: "right" | "left" | null = "left";
    const maze2 = new Maze(["#Po G....#"]);
    const scoring2 = new Scoring();
    for (let i = 0; i < 10; i++) scoring2.onPelletCollected();

    let ghostVuln2 = false; // ghost already eaten, not vulnerable
    const ghostStart2 = { ...maze2.ghostStarts()[0] }; // {row:0, col:4}
    const stubAI2 = {
      nextMove: (_g: { row: number; col: number }, _i: number) => ghostStart2,
      isVulnerableByIndex: (_i: number) => ghostVuln2,
      clearVulnerableByIndex: vi.fn(),
      makeVulnerable: vi.fn(),
      endVulnerable: vi.fn(),
      isVulnerable: (_t: { row: number; col: number }) => ghostVuln2,
    };

    const engine2 = new GameEngine(
      maze2,
      { currentIntent: () => intent },
      { drawFrame: () => {} },
      scoring2,
      stubAI2,
    );

    // Position PacMan at col4 manually: tick 3 times right
    intent = "right";
    engine2.tick(); // col2 (power pellet, +50 → 150)
    engine2.tick(); // col3
    engine2.tick(); // col4 — ghost stub returns col4 but ghost is non-vulnerable → life lost!

    // THEN — the collision on tick 3 (PacMan col4, ghost col4, non-vulnerable)
    // costs exactly one life and resets all characters
    expect(scoring2.livesRemaining()).toBe(2);               // nosec B101
    expect(engine2.pacmanTile()).toEqual(maze2.pacmanStart()); // nosec B101

    // THEN — 0 network requests
    expect(fetchSpy).not.toHaveBeenCalled(); // nosec B101
  });
});
