import { describe, expect, test } from "vitest";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-002.2-S2: The same pellet cannot be collected twice", () => {
  test("given a pellet already collected when collectPellet is called a second time then hasPellet remains false and pelletsRemaining does not decrease further", () => {
    // GIVEN
    const maze = new Maze();
    const tile = { row: 1, col: 1 };
    maze.collectPellet(tile); // first collection
    expect(maze.hasPellet(tile)).toBe(false); // nosec precondition
    const countAfterFirst = maze.pelletsRemaining();

    // WHEN
    maze.collectPellet(tile); // second collection — should be a no-op

    // THEN
    expect(maze.hasPellet(tile)).toBe(false); // nosec
    expect(maze.pelletsRemaining()).toBe(countAfterFirst); // nosec
    // no exception was thrown (reaching here proves it)
  });
});
