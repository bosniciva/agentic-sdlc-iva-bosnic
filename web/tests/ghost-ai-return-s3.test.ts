/**
 * GAMEPLAY-FE-007.2-S3
 * An eaten ghost has vulnerable=false immediately and walks back to its
 * start tile via a BFS next step (box tiles are walkable for this path only).
 */
import { describe, expect, test } from "vitest";
import { BOX_EXIT_TILE, GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-007.2-S3: eaten ghost returns to its start tile via BFS", () => {
  test("given ghost0 was eaten outside the box when nextStep runs then it steps back inside toward its start tile and is already non-vulnerable", () => {
    // GIVEN
    const maze = new Maze();
    const pacman = maze.pacmanStart();
    const ghostAI = new GhostAI(maze, () => pacman);
    const eatenTile = BOX_EXIT_TILE; // {row:11, col:13}, outside the box
    const startTile = maze.ghostStarts()[0]!; // {row:14, col:12}

    // Ghost 0 is vulnerable, then eaten: vulnerability clears immediately and
    // the AI enters the return state.
    ghostAI.makeVulnerable([startTile]);
    ghostAI.clearVulnerableByIndex(0);

    // WHEN
    const next = ghostAI.nextStep(eatenTile, 0, 100);

    // THEN — the BFS first step goes back through the door toward the start
    expect(next).toEqual({ row: 12, col: 13 }); // nosec B101
    expect(next).not.toEqual(startTile); // nosec B101
    // THEN — vulnerability cleared immediately on eating
    expect(ghostAI.isVulnerableByIndex(0)).toBe(false); // nosec B101
  });
});
