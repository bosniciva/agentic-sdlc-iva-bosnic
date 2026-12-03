/**
 * GAMEPLAY-FE-007.2-S2
 * Ghost 1 (release frame 30) stays on its start tile through frame 29 and
 * starts heading toward BOX_EXIT_TILE on frame 30.
 */
import { describe, expect, test } from "vitest";
import { BOX_EXIT_TILE, GhostAI, GHOST_RELEASE_FRAMES } from "../src/ghost-ai";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-007.2-S2: ghost 1 waits for its release frame", () => {
  test("given real maze and ghost1 on its start tile when nextStep runs on frame 29 then it stays; on frame 30 then it moves toward BOX_EXIT_TILE", () => {
    // GIVEN
    const maze = new Maze();
    const pacman = maze.pacmanStart();
    const ghostAI = new GhostAI(maze, () => pacman);
    const ghost1 = maze.ghostStarts()[1]!;
    expect(GHOST_RELEASE_FRAMES[1]).toBe(30); // nosec precondition

    // WHEN — frame 29, one frame before release
    const beforeRelease = ghostAI.nextStep(ghost1, 1, 29);

    // THEN — ghost 1 stays on its start tile
    expect(beforeRelease).toEqual(ghost1); // nosec B101

    // WHEN — frame 30, the release frame
    const onRelease = ghostAI.nextStep(ghost1, 1, 30);

    // THEN — first BFS step toward BOX_EXIT_TILE, upward inside the box
    expect(onRelease).toEqual({ row: 13, col: 13 }); // nosec B101
    expect(BOX_EXIT_TILE).toEqual({ row: 11, col: 13 }); // nosec B101
    expect(maze.isWalkable(onRelease) || maze.charAt(onRelease) === " ").toBe(true); // nosec B101
  });
});
