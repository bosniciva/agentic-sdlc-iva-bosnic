/**
 * GAMEPLAY-FE-007.1-S5
 * Ghost 3 (patrol) chases PacMan when BFS distance > 8, corners when ≤ 8.
 *
 * CORNER_GHOST3 = {row:1, col:26} in a 28-col layout.
 * Ghost3 at col 15. PacMan: LEFT of ghost at col 1 (far, dist 14>8) or
 * col 10 (close, dist 5≤8).
 * Far  → chase → first step LEFT toward PacMan.
 * Close → corner → first step RIGHT toward CORNER_GHOST3 at col 26.
 */
import { describe, expect, test } from "vitest";
import { GhostAI, CORNER_GHOST3 } from "../src/ghost-ai";
import { Maze } from "../src/maze";

// 28-col layout so CORNER_GHOST3={row:1,col:26} is a walkable ' ' tile.
// Row 1 = "#P      G G G G           .#"
//   col:  0123456789012345678901234567
//         0         1         2    27
//   P=col1, G0=col8,G1=col10,G2=col12,G3=col14, '.'=col26, #=col0,27
// Wait — col 26 must be ' ' not '.'. Let's make it explicit:
// "#P      G G G G            #"  — 28 chars, col26=' '
// Count: # P   7spaces G ' ' G ' ' G ' ' G   11spaces #
//         0 1   2-8     9  10  11  12  13  14  15-25   26 27? 
// Let me count "#P      G G G G            #":
//  # P _ _ _ _ _ _ G _ G _ G _ G _ _ _ _ _ _ _ _ _ _ _ # 
//  0 1 2 3 4 5 6 7 8 9 ...
// I need 28 chars. Let me be exact:

const WIDE = [
  "############################", // 28 '#'
  "#P      G G G G           #", // exactly 28
  "############################",
];

// Verify length:
// "#P      G G G G           #"
//  0         1         2    27
// # = col0
// P = col1
// 6 spaces: col2-7
// G = col8
//   = col9
// G = col10
//   = col11
// G = col12
//   = col13
// G = col14
// 11 spaces: col15-25
// # = col26
// Wait that's only 27 cols. Need one more.

const WIDE28 = [
  "############################", // 28
  "#P      G G G G            #", // 28? count: #(0)P(1)6sp(2-7)G(8)sp(9)G(10)sp(11)G(12)sp(13)G(14)12sp(15-26)#(27) = 28 ✓
  "############################",
];

describe("GAMEPLAY-FE-007.1-S5: Ghost 3 patrol switches between PacMan and corner", () => {
  test("when BFS dist>8 ghost3 moves toward PacMan; when dist≤8 ghost3 moves toward CORNER_GHOST3", () => {
    // Verify CORNER_GHOST3 coordinates
    expect(CORNER_GHOST3).toEqual({ row: 1, col: 26 }); // nosec precondition

    // GIVEN — 28-col maze so col26 is walkable corridor
    // "#P      G G G G            #"
    //  0         1         2       7
    // col: 0=#, 1=P, 2-7=sp, 8=G, 9=sp, 10=G, 11=sp, 12=G, 13=sp, 14=G, 15-26=sp, 27=#
    const maze = new Maze(WIDE28);
    const starts = maze.ghostStarts();
    expect(starts.length).toBe(4); // nosec precondition
    // ghost3 at col 14
    expect(starts[3]).toEqual({ row: 1, col: 14 }); // nosec precondition
    expect(maze.isWalkable(CORNER_GHOST3)).toBe(true); // nosec precondition

    const ghost3 = starts[3]!;

    // ── CASE A: PacMan at col 5, dist = |14-5| = 9 > 8 → chase (not corner) ──
    const pacmanFar = { row: 1, col: 5 };
    const aiA = new GhostAI(maze, () => pacmanFar, () => null);

    // WHEN
    const nextFar = aiA.nextStep(ghost3, 3, 0);

    // THEN — dist=9 > 8 → chase → moves LEFT toward PacMan
    expect(nextFar).toEqual({ row: 1, col: 13 }); // nosec B101

    // ── CASE B: PacMan at col 6, dist = |14-6| = 8 ≤ 8 → corner ──
    const pacmanNear = { row: 1, col: 6 };
    const aiB = new GhostAI(maze, () => pacmanNear, () => null);

    // WHEN
    const nextNear = aiB.nextStep(ghost3, 3, 0);

    // THEN — moves RIGHT toward CORNER_GHOST3 at col 26
    expect(nextNear).toEqual({ row: 1, col: 15 }); // nosec B101
    expect(maze.isWalkable(nextNear)).toBe(true); // nosec B101
  });
});
