/**
 * GAMEPLAY-FE-007.2-S2
 * Ghost 1 (release tick 4) stays on its start tile through tick 3 and
 * starts heading toward BOX_EXIT_TILE on tick 4.
 */
import { describe, expect, test } from "vitest";
import { BOX_EXIT_TILE, GhostAI } from "../src/ghost-ai";
import { GHOST_RELEASE_TICKS } from "../src/constants";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-007.2-S2: ghost 1 waits for its release frame", () => {
  test("given real maze and ghost1 on its start tile when nextStep runs on tick 3 then it stays; on tick 4 then it moves toward BOX_EXIT_TILE", () => {
    // GIVEN
    const maze = new Maze();
    const pacman = maze.pacmanStart();
    const ghostAI = new GhostAI(maze, () => pacman);
    const ghost1 = maze.ghostStarts()[1]!;
    expect(GHOST_RELEASE_TICKS[1]).toBe(4); // nosec precondition

    // WHEN — tick 3, one tick before release
    const beforeRelease = ghostAI.nextStep(ghost1, 1, 3);

    // THEN — ghost 1 stays on its start tile
    expect(beforeRelease).toEqual(ghost1); // nosec B101

    // WHEN — tick 4, the release tick
    const onRelease = ghostAI.nextStep(ghost1, 1, 4);

    // THEN — first BFS step toward BOX_EXIT_TILE, upward inside the box
    expect(onRelease).toEqual({ row: 13, col: 13 }); // nosec B101
    expect(BOX_EXIT_TILE).toEqual({ row: 11, col: 13 }); // nosec B101
    expect(maze.isWalkable(onRelease) || maze.charAt(onRelease) === " ").toBe(true); // nosec B101
  });
});
