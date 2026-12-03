/**
 * GAMEPLAY-FE-007.2 — GameEngine must call nextStep(ghost, index, frame)
 * on a GhostSource that provides it, passing the current frame number.
 *
 * Ghost 1 has GHOST_RELEASE_FRAMES[1]=30. With the real maze, ghost 1
 * starts inside the ghost box. If the engine passes the correct frame
 * counter to nextStep, ghost 1 stays on its start tile through frame 29
 * and moves on frame 30. If the engine still calls nextMove (which
 * ignores the frame), ghost 1 moves immediately because nextMove has
 * no release-delay logic.
 */
import { describe, expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import { GhostAI, GHOST_RELEASE_FRAMES } from "../src/ghost-ai";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import type { GameState } from "../src/renderer";

describe("GAMEPLAY-FE-007.2 engine uses nextStep(ghost, index, frame)", () => {
  test("ghost1 stays on start tile through frame 29 and moves on frame 30", () => {
    // GIVEN — real maze so the ghost box structure is active
    const maze = new Maze();
    expect(GHOST_RELEASE_FRAMES[1]).toBe(30); // nosec precondition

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

    // WHEN — run 29 frames
    for (let f = 1; f <= 29; f++) engine.tick();

    // THEN — ghost1 is still on its start tile at frame 29
    const state29 = frames[28]!;
    expect(state29.ghostStates![1]!.tile).toEqual(ghost1Start); // nosec B101

    // WHEN — run frame 30
    engine.tick();

    // THEN — ghost1 has moved away from its start tile at frame 30
    const state30 = frames[29]!;
    expect(state30.ghostStates![1]!.tile).not.toEqual(ghost1Start); // nosec B101
  });
});
