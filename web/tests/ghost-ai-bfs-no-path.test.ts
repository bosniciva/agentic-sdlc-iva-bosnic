/**
 * GAMEPLAY-FE-007.1-S2
 * Ghost stays on its current tile when BFS finds no path to PacMan.
 */
import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";

// Ghost is walled in on all four sides; PacMan is reachable from elsewhere.
// Layout: 5×5, ghost enclosed by walls at (2,2), PacMan at (0,2).
const LAYOUT = [
  "#P###",
  "#####",
  "##G##",
  "#####",
  "#####",
];

describe("GAMEPLAY-FE-007.1-S2: Ghost stays put when BFS finds no path", () => {
  test("given ghost enclosed by walls when nextStep called then returns current tile and throws nothing", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const pacman = maze.pacmanStart(); // (0,1) — the 'P' tile
    let engine = { pacmanTile: () => pacman, pacmanDirection: () => null as "up"|"left"|"down"|"right"|null };
    const ghostAI = new GhostAI(maze, () => engine.pacmanTile(), () => engine.pacmanDirection());
    const ghost = maze.ghostStarts()[0]; // (2,2)

    // WHEN
    let next: ReturnType<typeof ghostAI.nextStep> | undefined;
    expect(() => { next = ghostAI.nextStep(ghost, 0); }).not.toThrow(); // nosec B101

    // THEN
    expect(next).toEqual(ghost); // nosec B101
  });
});
