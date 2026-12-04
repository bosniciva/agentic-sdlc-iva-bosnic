import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-003.1-S3: Ties are broken up, left, down, right", () => {
  test("given up and left neighbours at equal distance when nextMove is called then the up neighbour wins", () => {
    // GIVEN
    // ghost on (5,6) and PacMan's target on (4,5): the up neighbour (4,6)
    // and the left neighbour (5,5) are both walkable and both at Manhattan
    // distance 1 from PacMan
    const maze = new Maze();
    const pacman = { row: 4, col: 5 };
    const ai = new GhostAI(maze, () => pacman);
    const ghost = { row: 5, col: 6 };
    expect(maze.isWalkable({ row: 4, col: 6 })).toBe(true); // nosec precondition
    expect(maze.isWalkable({ row: 5, col: 5 })).toBe(true); // nosec precondition

    // WHEN
    const next = ai.nextMove(ghost);

    // THEN
    // tie-break order up before left
    expect(next).toEqual({ row: 4, col: 6 }); // nosec
    expect(maze.isWalkable(next)).toBe(true); // nosec
  });
});
