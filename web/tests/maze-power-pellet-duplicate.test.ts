import { describe, expect, test } from "vitest";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-004.1-S2: The same power pellet cannot be collected twice", () => {
  test("given a power pellet already collected when collectPowerPellet is called a second time then hasPowerPellet remains false and powerPelletsRemaining does not decrease further", () => {
    // GIVEN
    const maze = new Maze();
    const tile = { row: 3, col: 1 };
    maze.collectPowerPellet(tile); // first collection
    expect(maze.hasPowerPellet(tile)).toBe(false); // nosec precondition
    const countAfterFirst = maze.powerPelletsRemaining();

    // WHEN
    maze.collectPowerPellet(tile); // second collection — must be no-op

    // THEN
    expect(maze.hasPowerPellet(tile)).toBe(false); // nosec B101
    expect(maze.powerPelletsRemaining()).toBe(countAfterFirst); // nosec B101
    // no exception thrown (reaching here proves it)
  });
});
