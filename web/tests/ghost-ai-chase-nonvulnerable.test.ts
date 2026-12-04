import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-004.2-S3: non-vulnerable ghost keeps chasing", () => {
  test("given ghost at (5,5) PacMan at (5,9) and vulnerable=false when nextMove is called then the ghost moves to (5,6)", () => {
    // GIVEN
    const maze = new Maze();
    const pacman = { row: 5, col: 9 };
    const ai = new GhostAI(maze, () => pacman);
    // explicitly NOT calling makeVulnerable — ghost chases by default
    const ghost = { row: 5, col: 5 };

    // WHEN
    const next = ai.nextMove(ghost);

    // THEN
    // smallest Manhattan distance to PacMan: (5,6) → distance 3
    expect(next).toEqual({ row: 5, col: 6 }); // nosec B101
  });
});
