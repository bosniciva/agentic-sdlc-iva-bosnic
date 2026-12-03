/**
 * GAMEPLAY-FE-007.4 — suspected bug: PacMan dies (a life is lost) while
 * ghosts are vulnerable. #resetPositions() must not silently end the
 * vulnerability window: the surviving ghosts stay vulnerable in
 * GameState.ghostStates, and the window still ends at powerPelletFrame + VULNERABLE_TICKS.
 */
import { describe, expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import type { GameState } from "../src/renderer";
import type { Tile } from "../src/maze";
import { VULNERABLE_TICKS } from "../src/constants";

// col: 0=# 1=. 2=P 3=o 4=. 5..8=G 9=. 10=#
const LAYOUT = ["#.Po.GGGG.#"];

describe("GAMEPLAY-FE-007.4: PacMan dies while ghosts are vulnerable", () => {
  test("given ghosts are vulnerable and a non-vulnerable ghost kills PacMan when the window ends then the survivors stay red until the original window end", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const scoring = new Scoring();
    const starts = maze.ghostStarts();
    const vulnerable = starts.map(() => false);

    // Ghost 0 is non-vulnerable (so it costs a life); ghosts 1-3 are vulnerable.
    const stubAI = {
      nextStep: (ghost: Tile) => ghost,
      nextMove: (ghost: Tile) => ghost,
      makeVulnerable: (): void => { vulnerable.fill(true); },
      endVulnerable: (): void => { vulnerable.fill(false); },
      clearVulnerableByIndex: (i: number): void => { vulnerable[i] = false; },
      isVulnerableByIndex: (i: number): boolean => (i === 0 ? false : vulnerable[i]!),
    };

    let intent: "right" | null = "right";
    let lastState: GameState | undefined;
    const engine = new GameEngine(
      maze,
      { currentIntent: () => intent },
      { drawFrame: (state: GameState) => { lastState = state; } },
      scoring,
      stubAI,
    );

    // tick 1: PacMan collects the power pellet; all ghost slots marked vulnerable.
    // tick 2: PacMan steps to col 4.
    engine.tick();
    engine.tick();

    // WHEN — tick 3: PacMan enters non-vulnerable ghost 0's tile and dies.
    engine.tick();
    intent = null; // PacMan stays on his reset tile from now on.

    // THEN — one life was lost (not a ghost eaten)
    expect(scoring.livesRemaining()).toBe(2); // nosec B101
    // THEN — the reset did NOT clear the window: ghosts 1-3 are still vulnerable
    expect(lastState!.ghostStates![0]!.vulnerable).toBe(false); // nosec B101
    for (let i = 1; i < starts.length; i++) {
      expect(lastState!.ghostStates![i]!.vulnerable).toBe(true); // nosec B101
    }

    // WHEN — the original window ends on frame powerPelletFrame + VULNERABLE_TICKS
    for (let f = 4; f <= 1 + VULNERABLE_TICKS; f++) engine.tick();

    // THEN — every ghost is non-vulnerable in the state the Renderer receives
    for (let i = 0; i < starts.length; i++) {
      expect(lastState!.ghostStates![i]!.vulnerable).toBe(false); // nosec B101
    }

    // WHEN — one more frame runs afterwards
    engine.tick();

    // THEN — the window stays ended (no ghost turns red again)
    for (let i = 0; i < starts.length; i++) {
      expect(lastState!.ghostStates![i]!.vulnerable).toBe(false); // nosec B101
    }
  });
});
