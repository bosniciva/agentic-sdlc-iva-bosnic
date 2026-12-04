/**
 * GAMEPLAY-FE-007.2-S4
 * When an eaten ghost reaches its start tile, the same release delay restarts.
 * Ghost 0 has GHOST_RELEASE_TICKS[0] = 0, so it exits immediately.
 */
import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { GHOST_RELEASE_TICKS } from "../src/constants";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-007.2-S4: eaten ghost restarts its release delay", () => {
  test("given ghost0 is returning and reaches its start tile when nextStep runs then it starts toward the box exit on that same frame", () => {
    // GIVEN
    const maze = new Maze();
    const pacman = maze.pacmanStart();
    const ghostAI = new GhostAI(maze, () => pacman);
    const startTile = maze.ghostStarts()[0]!;
    expect(GHOST_RELEASE_TICKS[0]).toBe(0); // nosec precondition

    ghostAI.makeVulnerable([startTile]);
    ghostAI.clearVulnerableByIndex(0);

    // WHEN — the return path arrives on its start tile on frame 100
    const next = ghostAI.nextStep(startTile, 0, 100);

    // THEN — delay 0 has restarted, so it exits toward BOX_EXIT_TILE
    expect(next).toEqual({ row: 13, col: 12 }); // nosec B101
    expect(next).not.toEqual(startTile); // nosec B101
    expect(ghostAI.isVulnerableByIndex(0)).toBe(false); // nosec B101
  });

  test("given ghost1 returns to its start tile on frame 100 when nextStep runs then it waits its full 4-tick delay before exiting", () => {
    // GIVEN
    const maze = new Maze();
    const pacman = maze.pacmanStart();
    const ghostAI = new GhostAI(maze, () => pacman);
    const startTile = maze.ghostStarts()[1]!;
    expect(GHOST_RELEASE_TICKS[1]).toBe(4); // nosec precondition

    ghostAI.makeVulnerable([startTile]);
    ghostAI.clearVulnerableByIndex(1);

    // WHEN — the return path arrives on frame 100
    const onArrival = ghostAI.nextStep(startTile, 1, 100);

    // THEN — the full 4-tick delay restarts from the arrival frame
    expect(onArrival).toEqual(startTile); // nosec B101

    // WHEN — frame 104, the restarted release frame
    const onRestartedRelease = ghostAI.nextStep(startTile, 1, 104);

    // THEN — it starts toward the box exit
    expect(onRestartedRelease).toEqual({ row: 13, col: 13 }); // nosec B101
  });
});
