/**
 * GAMEPLAY-FE-007.1-S1
 * Ghost 0 (chaser) moves one BFS step toward PacMan.
 */
import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";

// Row 5 cols 1–9 is fully walkable corridor.
// Layout: 10 rows × 11 cols, one walkable corridor row.
const LAYOUT = [
  "###########",
  "###########",
  "###########",
  "###########",
  "###########",
  "# G     P #",   // row 5: G at col 2, PacMan at col 8, spaces col 3-7
  "###########",
  "###########",
  "###########",
  "###########",
];

describe("GAMEPLAY-FE-007.1-S1: Ghost 0 (chaser) BFS step toward PacMan", () => {
  test("given ghost0 at (5,2) and PacMan at (5,8) on a straight corridor when nextStep called then returns (5,3)", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const pacman = { row: 5, col: 8 };
    let engine = { pacmanTile: () => pacman, pacmanDirection: () => null as "up"|"left"|"down"|"right"|null };
    const ghostAI = new GhostAI(maze, () => engine.pacmanTile(), () => engine.pacmanDirection());
    const ghost0 = maze.ghostStarts()[0]; // (5,2) — the 'G' tile

    // WHEN
    const next = ghostAI.nextStep(ghost0, 0);

    // THEN
    expect(next).toEqual({ row: 5, col: 3 }); // nosec B101
    expect(maze.isWalkable(next)).toBe(true);  // nosec B101
  });
});
