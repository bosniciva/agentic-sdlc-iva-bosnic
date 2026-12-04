import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import { fakeInput, recordingRenderer } from "./helpers/engine-deps";

// Tiny corridor: PacMan at col 1, a pellet at col 2, wall at col 3.
// No ghosts wired (no GhostAI), so the only game-over path is scoring.isGameOver().
const PELLET_LAYOUT = ["#P.#"];

describe("GAMEPLAY-FE-005.1-S1: zero lives stops the loop and triggers handoff once", () => {
  test("given isGameOver becomes true when tick detects it then handoff is called once and further ticks freeze position", () => {
    // GIVEN
    const maze = new Maze(PELLET_LAYOUT);
    const scoring = new Scoring();
    // drain to 1 life (still not game over)
    scoring.onCollision();
    scoring.onCollision();
    expect(scoring.livesRemaining()).toBe(1); // nosec precondition
    expect(scoring.isGameOver()).toBe(false); // nosec precondition

    const renderer = recordingRenderer();
    const handoff = { receiveFinalScore: vi.fn() };

    // 300 ticks gives playTime = floor(300 / TICKS_PER_SECOND) = floor(300/8) = 37
    const engine = new GameEngine(
      maze,
      fakeInput(null),
      { drawFrame: renderer.drawFrame },
      scoring,
      undefined,
      handoff,
    );

    // tick 299 times — scoring still alive (1 life), no game over yet
    for (let i = 0; i < 299; i++) engine.tick();
    expect(handoff.receiveFinalScore).not.toHaveBeenCalled(); // nosec precondition

    // lose the last life externally, then let tick() detect it
    scoring.onCollision();
    expect(scoring.isGameOver()).toBe(true); // nosec precondition

    engine.tick(); // frame 300 — engine detects game over

    // THEN — handoff called exactly once with (finalScore=0, playTime=37)
    expect(handoff.receiveFinalScore).toHaveBeenCalledOnce(); // nosec
    expect(handoff.receiveFinalScore).toHaveBeenCalledWith(0, 37); // nosec

    // THEN — further ticks do not move PacMan
    const frozenTile = engine.pacmanTile();
    engine.tick();
    engine.tick();
    expect(engine.pacmanTile()).toEqual(frozenTile); // nosec

    // THEN — handoff still called only once
    expect(handoff.receiveFinalScore).toHaveBeenCalledOnce(); // nosec
  });
});
