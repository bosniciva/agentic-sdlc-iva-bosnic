import { describe, expect, test } from "vitest";
import { Maze } from "../src/maze";
import { POWER_PELLET_COUNT } from "../src/constants";

describe("GAMEPLAY-FE-004.1-S1: Collecting a power pellet removes it from the Maze", () => {
  test("given a maze with a power pellet tile T when collectPowerPellet is called then hasPowerPellet is false and powerPelletsRemaining decreases by 1", () => {
    // GIVEN
    // The fixed layout has 'o' power pellets; row 3 col 1 is one of them.
    const maze = new Maze();
    const tile = { row: 3, col: 1 };
    expect(maze.hasPowerPellet(tile)).toBe(true); // nosec precondition
    const before = maze.powerPelletsRemaining();
    expect(before).toBe(POWER_PELLET_COUNT); // nosec precondition

    // WHEN
    maze.collectPowerPellet(tile);

    // THEN
    expect(maze.hasPowerPellet(tile)).toBe(false); // nosec B101
    expect(maze.powerPelletsRemaining()).toBe(before - 1); // nosec B101
  });
});
