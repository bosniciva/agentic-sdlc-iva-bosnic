import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";

// Open corridor row 5 in the full fixed maze.
// Ghost at (5,5), PacMan at (5,9): (5,4) increases distance from 4 to 5.

describe("GAMEPLAY-FE-004.2-S1: vulnerable ghost flees PacMan", () => {
  test("given ghost at (5,5) PacMan at (5,9) and vulnerable=true when nextMove is called then the ghost moves to (5,4)", () => {
    // GIVEN
    const maze = new Maze();
    const pacman = { row: 5, col: 9 };
    const ai = new GhostAI(maze, () => pacman);
    ai.makeVulnerable({ row: 5, col: 5 });
    const ghost = { row: 5, col: 5 };

    // WHEN
    const next = ai.nextMove(ghost);

    // THEN
    // largest Manhattan distance from PacMan is (5,4) → distance 5
    expect(next).toEqual({ row: 5, col: 4 }); // nosec B101
  });
});
