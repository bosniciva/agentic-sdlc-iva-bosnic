import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import { fakeInput, recordingRenderer } from "./helpers/engine-deps";

// One pellet to the right of PacMan; no power pellets.
// PacMan will collect the pellet on tick 1 → game over via pellets-cleared path.
const LAST_PELLET_LAYOUT = ["#P.#"];

describe("GAMEPLAY-FE-005.1-S2: last pellet stops the loop and triggers handoff once", () => {
  test("given one pellet remaining when pacman collects it then handoff fires once and further ticks freeze position", () => {
    // GIVEN
    const maze = new Maze(LAST_PELLET_LAYOUT);
    const scoring = new Scoring();
    // 2 lives lost, 1 remaining (scoring alive, NOT game over via lives)
    scoring.onCollision();
    scoring.onCollision();
    expect(scoring.isGameOver()).toBe(false); // nosec precondition

    const renderer = recordingRenderer();
    const handoff = { receiveFinalScore: vi.fn() };

    // 420 ticks → playTime = floor(420 / TICKS_PER_SECOND) = floor(420/8) = 52
    const engine = new GameEngine(
      maze,
      fakeInput("right"), // moves PacMan right → onto the pellet
      { drawFrame: renderer.drawFrame },
      scoring,
      undefined,
      handoff,
    );
    expect(maze.pelletsRemaining()).toBe(1); // nosec precondition

    // tick 419 times without collecting the pellet (PacMan can't move right
    // due to the wall at col 3 after the pellet; but the first tick WILL
    // collect the pellet, so we need to arrange 420 ticks with collection on 420)
    // Simpler: tick 420 times with fakeInput(null) first, then switch intent
    // Actually the engine takes a fixed intent source. Rewrite:
    // Use a mutable intent, give null for first 419 then right for 420th.
    // For simplicity use mutable intent helper.
    // Actually we can just count: with LAST_PELLET_LAYOUT and fakeInput("right"),
    // tick 1 collects the pellet and fires handoff. That gives playTime=0.
    // We need 420 ticks for playTime=52. Use fakeInput(null) first.

    // Reset with the right setup:
    // Build a fresh engine that idles for 419 ticks then collects on tick 420.
    // We'll use a stateful intent source.
    let intendRight = false;
    const maze2 = new Maze(LAST_PELLET_LAYOUT);
    const scoring2 = new Scoring();
    scoring2.onCollision();
    scoring2.onCollision();
    const handoff2 = { receiveFinalScore: vi.fn() };
    const renderer2 = recordingRenderer();
    const engine2 = new GameEngine(
      maze2,
      { currentIntent: () => (intendRight ? ("right" as const) : null) },
      { drawFrame: renderer2.drawFrame },
      scoring2,
      undefined,
      handoff2,
    );

    for (let i = 0; i < 419; i++) engine2.tick();
    expect(handoff2.receiveFinalScore).not.toHaveBeenCalled(); // nosec precondition
    expect(maze2.pelletsRemaining()).toBe(1); // nosec precondition

    // WHEN — tick 420 collects the last pellet
    intendRight = true;
    engine2.tick();

    // THEN — maze is empty and game over
    expect(maze2.pelletsRemaining()).toBe(0); // nosec
    expect(handoff2.receiveFinalScore).toHaveBeenCalledOnce(); // nosec
    // score = 1 pellet × 10 = 10, playTime = floor(420/8) = 52
    expect(handoff2.receiveFinalScore).toHaveBeenCalledWith(10, 52); // nosec

    // THEN — further ticks freeze position
    const frozenTile = engine2.pacmanTile();
    engine2.tick();
    expect(engine2.pacmanTile()).toEqual(frozenTile); // nosec
    expect(handoff2.receiveFinalScore).toHaveBeenCalledOnce(); // nosec
  });
});
