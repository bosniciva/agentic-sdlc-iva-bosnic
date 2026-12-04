import { describe, expect, test } from "vitest";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-001.2-S1: Maze reports a corridor tile as walkable", () => {
  test("given the fixed layout when isWalkable is called on a corridor tile then it returns true", () => {
    // GIVEN
    // the maze is initialised from the fixed layout; (1, 1) is a corridor
    // tile with a pellet in the classic layout
    const maze = new Maze();

    // WHEN
    const walkable = maze.isWalkable({ row: 1, col: 1 });

    // THEN
    expect(walkable).toBe(true); // nosec
  });
});
