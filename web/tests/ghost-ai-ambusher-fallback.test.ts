/**
 * GAMEPLAY-FE-007.1-S4
 * Ghost 1 falls back to PacMan's tile when all 4 tiles ahead are walls.
 */
import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-007.1-S4: Ghost 1 falls back to PacMan's tile when 4 tiles ahead is a wall", () => {
  test("given PacMan at (1,2) moving right and col 3 is a wall when nextStep for ghost1 called then target falls back to PacMan's tile", () => {
    // GIVEN
    // Row 1: # G P # # # # G . . #
    //   col:  0 1 2 3 4 5 6 7 8 9 10
    //   G0=col1, PacMan=col2, wall at cols 3-6, G1=col7
    // PacMan at (1,2) moving right → cols 3,4,5,6 are walls → fallback = (1,2).
    // Ghost1 at (1,7): BFS from (1,7) to (1,2) → first step = (1,8)? No — (1,8),(1,9) are walkable
    // but (1,2) is to the LEFT. BFS from (1,7) to (1,2): can't cross the wall cols 3-6!
    // So BFS can't reach (1,2) from (1,7) → ghost stays put.
    // That tests the "no path" branch, not the fallback target.
    //
    // Need connected layout where fallback is PacMan's tile (reachable), not stuck.
    // Layout: 3×11
    // row 0: # # # # # # # # # # #
    // row 1: # G P # G . . . . . #    G0=col1, PacMan=col2, wall col3, G1=col4
    // row 2: # # # # # # # # # # #
    // PacMan at (1,2) moving right → col3=wall → fallback=(1,2).
    // Ghost1 at (1,4): BFS from (1,4) to (1,2) → blocked by wall at col3 → no path → stays (1,4).
    // That tests the same "no path" branch.
    //
    // Need: ghost1 can reach PacMan via a detour but NOT via the direct path.
    // row 0: . . . . . . . . . . .
    // row 1: # G P # G . . . . . #
    // row 2: . . . . . . . . . . .
    // Ghost1 at (1,4) → PacMan at (1,2): BFS uses rows 0,2 to go around → reaches (1,2).
    // Target = (1,2) (PacMan tile, fallback). Ghost1 BFS from (1,4) to (1,2) via row 0:
    //   (1,4)→(0,4)→(0,3)→(0,2)→(1,2)? But row 0 has no wall... first step = (0,4).
    // vs if target were (1,6): first step = (1,5) (right along row 1).
    // These differ! Ghost moving up vs right tells us the target was different.

    const layout = [
      "           ",  // row 0: all spaces (walkable corridor)
      "#GP#G     #",  // row 1: G0=col1, PacMan=col2, wall col3, G1=col4
      "           ",  // row 2: all spaces
    ]; // 3×11

    const maze = new Maze(layout);
    const starts = maze.ghostStarts();
    // ghost0=(1,1), ghost1=(1,4)
    expect(starts.length).toBeGreaterThanOrEqual(2); // nosec precondition

    const pacmanPos = { row: 1, col: 2 };
    const ghostAI = new GhostAI(
      maze,
      () => pacmanPos,
      () => "right" as const,
    );

    const ghost1 = starts[1]!; // (1,4)

    // WHEN
    const next = ghostAI.nextStep(ghost1, 1, 0);

    // THEN — col 3 is a wall so col4,5,6 are the first 1,2,3 steps right,
    // but col3 is wall → loop: steps=4→(1,6) walkable! Found: target=(1,6).
    // Wait: col3='#' but col4,5,6,7... let me recount.
    // layout[1] = "#GP#G     #"
    //   col: 0 1 2 3 4 5 6 7 8 9 10
    //   #  G  P  #  G  ' '' '' '' '' '  #
    // PacMan at (1,2) moving right:
    //   step4=(1,6) → layout[1][6]=' ' walkable → target=(1,6).
    // So fallback is NOT triggered here — (1,6) is walkable.
    //
    // Need ALL 4 steps to be walls. Put walls at cols 3,4,5,6:
    // layout[1] = "#GP####    #"  — but then we need G1 beyond col6.

    // REDESIGN — use a layout where steps 1-4 are all walls:
    // layout[1] = "#GP#### G  #"
    //   col: 0 1 2 3 4 5 6 7 8 9 10 11
    //   #  G  P  #  #  #  #  ' '  G  ' '  ' '  #
    // PacMan at (1,2) moving right → cols 3,4,5,6 = wall → fallback = (1,2).
    // Ghost1 at (1,8): BFS to (1,2). Path: row0 corridor → (0,8)→...→(0,2)→(1,2).
    // First step = (0,8) (up).
    // If target were (1,6): first step = (1,7) (left). Different!

    const layout2 = [
      "            ",  // row 0: all spaces (12 cols)
      "#GP#### G  #",  // row 1: G0=col1,P=col2,walls 3-6,G1=col8
      "            ",  // row 2: all spaces
    ]; // 3×12

    const maze2 = new Maze(layout2);
    const starts2 = maze2.ghostStarts();
    expect(starts2.length).toBeGreaterThanOrEqual(2); // nosec precondition

    const pacmanPos2 = { row: 1, col: 2 };
    const ghostAI2 = new GhostAI(
      maze2,
      () => pacmanPos2,
      () => "right" as const,
    );

    const ghost1b = starts2[1]!; // (1,8)

    // WHEN
    const next2 = ghostAI2.nextStep(ghost1b, 1, 0);

    // THEN — fallback target = (1,2) = PacMan's tile.
    // BFS from (1,8) to (1,2): row0 corridor → first step = (0,8) (up).
    expect(next2).toEqual({ row: 0, col: 8 }); // nosec B101
    expect(maze2.isWalkable(next2)).toBe(true); // nosec B101
  });
});
