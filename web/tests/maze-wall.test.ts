import { describe, expect, test } from "vitest";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-001.2-S2: Maze reports a wall tile as not walkable", () => {
  test("given the fixed layout when isWalkable is called on a wall tile then it returns false", () => {
    // GIVEN
    // the maze is initialised from the fixed layout; (0, 0) is a wall tile
    // on the maze border
    const maze = new Maze();

    // WHEN
    const walkable = maze.isWalkable({ row: 0, col: 0 });

    // THEN
    expect(walkable).toBe(false); // nosec
  });
});
