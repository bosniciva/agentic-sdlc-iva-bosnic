/**
 * GAMEPLAY-FE-007.4-S1
 * The Game Engine flips every ghost to non-vulnerable in the GameState it
 * hands to the Renderer when the VULNERABLE_TICKS-tick window ends — the transition is
 * observable through GameState, not only inside GhostAI.
 *
 * Frame convention (reconciled): the engine increments its frame counter
 * before moving PacMan, so a pellet on PacMan's next tile is collected on
 * frame 1 and the window ends at frame 1 + VULNERABLE_TICKS = VULNERABLE_TICKS + 1.
 */
import { describe, expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import { fakeInput } from "./helpers/engine-deps";
import type { GameState } from "../src/renderer";
import type { Tile } from "../src/maze";
import { VULNERABLE_TICKS } from "../src/constants";

// Row: # P o . . . # G G G G #
const LAYOUT = ["#Po...#GGGG#"];

describe("GAMEPLAY-FE-007.4-S1: window end is visible through GameState", () => {
  test("given a power pellet was collected when the window ends then all four ghosts are non-vulnerable in the state the renderer receives", () => {
    // GIVEN — a mocked GhostAI whose vulnerability state we control, and a
    // recording renderer that keeps every GameState it is given.
    const maze = new Maze(LAYOUT);
    const scoring = new Scoring();
    const ghostCount = maze.ghostStarts().length;
    const vulnerable = new Array<boolean>(ghostCount).fill(false);
    const drawn: GameState[] = [];

    const ghostAI = {
      nextStep: (ghost: Tile): Tile => ghost,
      nextMove: (ghost: Tile): Tile => ghost,
      makeVulnerable: (): void => { vulnerable.fill(true); },
      endVulnerable: (): void => { vulnerable.fill(false); },
      clearVulnerableByIndex: (i: number): void => { vulnerable[i] = false; },
      isVulnerableByIndex: (i: number): boolean => vulnerable[i]!,
    };

    const engine = new GameEngine(
      maze,
      fakeInput("right"),
      { drawFrame: (state: GameState) => { drawn.push(state); } },
      scoring,
      ghostAI,
    );

    // tick 1 — PacMan collects the power pellet; every ghost becomes vulnerable.
    engine.tick();
    expect(vulnerable.every(Boolean)).toBe(true); // nosec precondition

    // Run to frame VULNERABLE_TICKS (still inside the window: VULNERABLE_TICKS - 1 < VULNERABLE_TICKS).
    for (let i = 2; i <= VULNERABLE_TICKS; i++) engine.tick();
    expect(drawn.at(-1)!.ghostStates!.every((g) => g.vulnerable)).toBe(true); // nosec precondition

    // WHEN — frame VULNERABLE_TICKS + 1, the end of the VULNERABLE_TICKS-tick window
    const drawsBefore = drawn.length;
    engine.tick();

    // THEN — the Renderer was called once with the updated GameState
    expect(drawn.length).toBe(drawsBefore + 1); // nosec B101
    const state = drawn.at(-1)!;
    expect(state.ghostStates).toHaveLength(ghostCount); // nosec B101
    // THEN — no ghost in that GameState is vulnerable
    expect(state.ghostStates!.some((g) => g.vulnerable)).toBe(false); // nosec B101
  });
});
