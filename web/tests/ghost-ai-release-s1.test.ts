/**
 * GAMEPLAY-FE-007.2-S1
 * Ghost 0 (release tick 0) immediately starts heading toward BOX_EXIT_TILE.
 */
import { describe, expect, test } from "vitest";
import { GhostAI, BOX_EXIT_TILE } from "../src/ghost-ai";
import { GHOST_RELEASE_TICKS } from "../src/constants";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-007.2-S1: Ghost 0 starts exiting the box at tick 0", () => {
  test("given real maze and ghost0 on its start tile when nextStep is called on frame 0 then first step is toward BOX_EXIT_TILE", () => {
    // GIVEN
    const maze = new Maze();
    expect(GHOST_RELEASE_TICKS[0]).toBe(0); // nosec precondition

    const pacman = maze.pacmanStart();
    let engine = { pacmanTile: () => pacman };
    const ghostAI = new GhostAI(maze, () => engine.pacmanTile(), () => null);

    const ghost0 = maze.ghostStarts()[0]!; // {row:14, col:12}

    // WHEN
    const next = ghostAI.nextStep(ghost0, 0, 0);

    // THEN — first step toward BOX_EXIT_TILE={row:11,col:13}, not toward PacMan
    // BFS from (14,12) to (11,13) via box-walkable: goes up through box interior
    expect(next).not.toEqual(ghost0);       // nosec B101 — moved
    expect(maze.isWalkable(next) || maze.charAt(next) === '-' || maze.charAt(next) === ' ').toBe(true); // nosec B101
    // The first step upward from (14,12) is (13,12)
    expect(next).toEqual({ row: 13, col: 12 }); // nosec B101
  });
});
