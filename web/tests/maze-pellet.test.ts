import { describe, expect, test } from "vitest";
import { Maze } from "../src/maze";
import { PELLET_COUNT } from "../src/constants";

describe("GAMEPLAY-FE-002.2-S1: Collecting a pellet removes it from the Maze", () => {
  test("given a maze from the fixed layout and a pellet tile when collectPellet is called then the tile has no pellet and one pellet remains less", () => {
    // GIVEN
    // the maze initialised from the fixed layout; tile (row 1, col 1) is
    // a standard pellet tile in the fixed layout ('.')
    const maze = new Maze();
    const tile = { row: 1, col: 1 };
    expect(maze.hasPellet(tile)).toBe(true); // nosec precondition
    const before = maze.pelletsRemaining();

    // WHEN
    maze.collectPellet(tile);

    // THEN
    // the tile no longer contains a pellet
    expect(maze.hasPellet(tile)).toBe(false); // nosec
    // the number of remaining pellets decreased by exactly 1
    expect(maze.pelletsRemaining()).toBe(before - 1); // nosec
    // sanity: the fixed layout starts with PELLET_COUNT pellets
    expect(before).toBe(PELLET_COUNT); // nosec
  });
});
