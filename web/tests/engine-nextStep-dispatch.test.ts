/**
 * GAMEPLAY-FE-007.2 — GameEngine must call nextStep(ghost, index, frame)
 * on a GhostSource that provides it, passing the current frame number.
 *
 * Ghost 1 has GHOST_RELEASE_TICKS[1]=4. With the real maze, ghost 1
 * starts inside the ghost box. If the engine passes the correct frame
 * counter to nextStep, ghost 1 stays on its start tile through tick 3
 * and moves on tick 4. If the engine still calls nextMove (which
 * ignores the frame), ghost 1 moves immediately because nextMove has
 * no release-delay logic.
 */
import { describe, expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import { GhostAI } from "../src/ghost-ai";
import { GHOST_RELEASE_TICKS } from "../src/constants";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import type { GameState } from "../src/renderer";

describe("GAMEPLAY-FE-007.2 engine uses nextStep(ghost, index, frame)", () => {
  test("ghost1 stays on start tile through tick 3 and moves on tick 4", () => {
    // GIVEN — real maze so the ghost box structure is active
    const maze = new Maze();
    expect(GHOST_RELEASE_TICKS[1]).toBe(4); // nosec precondition

    const scoring = new Scoring();
    let engine: GameEngine;
    const ghostAI = new GhostAI(maze, () => engine.pacmanTile(), () => null);

    const frames: GameState[] = [];
    engine = new GameEngine(
      maze,
      { currentIntent: () => null }, // PacMan stays put
      { drawFrame: (s: GameState) => frames.push(s) },
      scoring,
      ghostAI,
    );

    const ghost1Start = maze.ghostStarts()[1]!; // {row:14, col:13}

    // WHEN — run 3 ticks
    for (let f = 1; f <= 3; f++) engine.tick();

    // THEN — ghost1 is still on its start tile at tick 3
    const state3 = frames[2]!;
    expect(state3.ghostStates![1]!.tile).toEqual(ghost1Start); // nosec B101

    // WHEN — run tick 4
    engine.tick();

    // THEN — ghost1 has moved away from its start tile at tick 4
    const state4 = frames[3]!;
    expect(state4.ghostStates![1]!.tile).not.toEqual(ghost1Start); // nosec B101
  });
});
