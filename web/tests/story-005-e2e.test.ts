/**
 * GAMEPLAY-STORY-005 — Game over with final score (Vitest-level E2E)
 *
 * Uses real Scoring, real Maze, real GhostAI where needed, real Renderer
 * with a fake canvas context, and a stub HandoffTarget.
 * No browser, no network.
 */
import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import { Renderer } from "../src/renderer";
import { InputHandler } from "../src/input-handler";
import { fakeTarget } from "./helpers/fake-target";
import type { FakeContextLike } from "./helpers/fake-context";

function makeCtx(): FakeContextLike {
  return {
    fillStyle: "",
    fillRect: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// GAMEPLAY-STORY-005-S1
// Losing the last life ends the game with the final score
// ─────────────────────────────────────────────────────────────────────────────
describe("GAMEPLAY-STORY-005-S1: losing the last life ends the game with the final score", () => {
  test("given 1 life and 300 frames elapsed when the last life is lost then isGameOver true finalScore frozen handoff called once no further movement 0 network calls", () => {
    // GIVEN — tiny one-pellet maze; PacMan col 1, pellet col 2, wall col 3.
    // No GhostAI so the only game-over path is scoring.isGameOver().
    // We trigger game over externally to control the exact frame number.
    const maze = new Maze(["#P.#"]);
    const scoring = new Scoring();
    // Drain to 1 life
    scoring.onCollision();
    scoring.onCollision();
    expect(scoring.livesRemaining()).toBe(1); // nosec precondition
    expect(scoring.isGameOver()).toBe(false); // nosec precondition

    const handoff = { receiveFinalScore: vi.fn() };
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const renderer = new Renderer();
    const ctx = makeCtx();
    const engine = new GameEngine(
      maze,
      { currentIntent: () => null },
      { drawFrame: (state) => renderer.drawFrame(state, ctx) },
      scoring,
      undefined,
      handoff,
    );

    // tick 299 times — scoring still alive (1 life), game not over yet
    for (let i = 0; i < 299; i++) engine.tick();
    expect(handoff.receiveFinalScore).not.toHaveBeenCalled(); // nosec precondition

    // lose the last life externally, then let tick() detect it on frame 300
    scoring.onCollision();
    expect(scoring.isGameOver()).toBe(true); // nosec precondition

    // WHEN — frame 300: engine detects game over
    engine.tick();

    // THEN — Scoring.isGameOver() is true and finalScore is frozen at 0
    expect(scoring.isGameOver()).toBe(true); // nosec B101
    expect(scoring.finalScore()).toBe(0); // nosec B101
    // THEN — play time = floor(300/8) = 37 seconds
    expect(handoff.receiveFinalScore).toHaveBeenCalledWith(0, 37); // nosec B101
    // THEN — handoff called exactly once
    expect(handoff.receiveFinalScore).toHaveBeenCalledOnce(); // nosec B101

    // THEN — further ticks leave PacMan frozen
    const frozenTile = engine.pacmanTile();
    engine.tick();
    engine.tick();
    expect(engine.pacmanTile()).toEqual(frozenTile); // nosec B101

    // THEN — still only one handoff
    expect(handoff.receiveFinalScore).toHaveBeenCalledOnce(); // nosec B101

    // THEN — 0 network requests during the entire sequence
    expect(fetchSpy).not.toHaveBeenCalled(); // nosec B101
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GAMEPLAY-STORY-005-S2
// Eating the last pellet ends the game
// ─────────────────────────────────────────────────────────────────────────────
describe("GAMEPLAY-STORY-005-S2: eating the last pellet ends the game", () => {
  test("given 2 lives score 900 420 ticks elapsed and 1 pellet remaining when pacman collects the last pellet then game over handoff once playTime=52 no further movement 0 network calls", () => {
    // GIVEN — tiny maze: PacMan col 1, one pellet col 2, wall col 3.
    // No power pellets in this layout (no 'O' tile), so the game-over
    // condition fires when the single pellet is collected.
    const maze = new Maze(["#P.#"]);
    const scoring = new Scoring();
    // 2 lives = 1 collision
    scoring.onCollision();
    // Build score to 900 without touching the maze:
    // 4 × GHOST_EAT_POINTS(200) = 800, plus 10 × PELLET_POINTS(10) = 100 → 900
    for (let i = 0; i < 4; i++) scoring.onGhostEaten();
    for (let i = 0; i < 10; i++) scoring.onPelletCollected();
    expect(scoring.currentScore()).toBe(900); // nosec precondition
    expect(scoring.livesRemaining()).toBe(2); // nosec precondition
    expect(maze.pelletsRemaining()).toBe(1); // nosec precondition

    const handoff = { receiveFinalScore: vi.fn() };
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    // Mutable intent: null for frames 1–419, then right on frame 420
    let goRight = false;
    const engine = new GameEngine(
      maze,
      { currentIntent: () => (goRight ? ("right" as const) : null) },
      { drawFrame: () => {} },
      scoring,
      undefined,
      handoff,
    );

    // tick 419 times without collecting the pellet
    for (let i = 0; i < 419; i++) engine.tick();
    expect(handoff.receiveFinalScore).not.toHaveBeenCalled(); // nosec precondition
    expect(maze.pelletsRemaining()).toBe(1); // nosec precondition

    // WHEN — frame 420 collects the last pellet
    goRight = true;
    engine.tick();

    // THEN — maze is empty of pellets
    expect(maze.pelletsRemaining()).toBe(0); // nosec B101
    // THEN — game state stops updating (handoff fired)
    expect(handoff.receiveFinalScore).toHaveBeenCalledOnce(); // nosec B101
    // score = 900 (pre-built) + 10 (last pellet collected via engine) = 910
    // play time = floor(420/8) = 52
    expect(handoff.receiveFinalScore).toHaveBeenCalledWith(910, 52); // nosec B101

    // THEN — further ticks freeze position and do not re-trigger the handoff
    const frozenTile = engine.pacmanTile();
    engine.tick();
    expect(engine.pacmanTile()).toEqual(frozenTile); // nosec B101
    expect(handoff.receiveFinalScore).toHaveBeenCalledOnce(); // nosec B101

    // THEN — 0 network requests
    expect(fetchSpy).not.toHaveBeenCalled(); // nosec B101
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GAMEPLAY-STORY-005-S3
// Input after game over has no effect
// ─────────────────────────────────────────────────────────────────────────────
describe("GAMEPLAY-STORY-005-S3: input after game over has no effect", () => {
  test("given the game has ended when ArrowRight is pressed 10 times and 10 ticks run then position is unchanged ghost positions unchanged and no second handoff occurs", () => {
    // GIVEN — small maze: PacMan col 1, one open tile col 2, wall col 3.
    // End the game via scoring path (drain all lives).
    const maze = new Maze(["#P.#"]);
    const scoring = new Scoring();
    const handoff = { receiveFinalScore: vi.fn() };
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const target = fakeTarget();
    const input = new InputHandler(target);
    const renderer = new Renderer();
    const ctx = makeCtx();

    const engine = new GameEngine(
      maze,
      input,
      { drawFrame: (state) => renderer.drawFrame(state, ctx) },
      scoring,
      undefined,
      handoff,
    );

    // Drive to game over: drain all 3 lives externally, then tick to detect
    scoring.onCollision();
    scoring.onCollision();
    scoring.onCollision(); // 0 lives
    expect(scoring.isGameOver()).toBe(true); // nosec precondition

    engine.tick(); // frame 1: engine detects game over and dispatches handoff
    expect(handoff.receiveFinalScore).toHaveBeenCalledOnce(); // nosec precondition

    const frozenPacman = engine.pacmanTile();
    const frozenGhosts = engine.ghostTiles();

    // WHEN — the player presses ArrowRight 10 times and 10 more ticks run
    for (let i = 0; i < 10; i++) {
      target.dispatch("keydown", "ArrowRight");
    }
    for (let i = 0; i < 10; i++) engine.tick();

    // THEN — PacMan's tile position is unchanged
    expect(engine.pacmanTile()).toEqual(frozenPacman); // nosec B101
    // THEN — ghost positions are unchanged (no ghosts without GhostAI)
    expect(engine.ghostTiles()).toEqual(frozenGhosts); // nosec B101
    // THEN — no second handoff
    expect(handoff.receiveFinalScore).toHaveBeenCalledOnce(); // nosec B101
    // THEN — 0 network requests
    expect(fetchSpy).not.toHaveBeenCalled(); // nosec B101
  });
});
