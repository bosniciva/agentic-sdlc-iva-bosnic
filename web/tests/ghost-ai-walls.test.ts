import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-003.1-S2: Ghost never enters a wall tile", () => {
  test("given a ghost whose only walkable neighbour is behind it when nextMove is called then the returned tile is walkable", () => {
    // GIVEN
    // the ghost stands on the left tunnel mouth (14,0): up, down and the
    // map edge on its left are not walkable; only (14,1) is. PacMan is far
    // up-left, so a naive step would try to enter a wall or leave the map
    const maze = new Maze();
    const pacman = { row: 0, col: 0 };
    const ai = new GhostAI(maze, () => pacman);
    const ghost = { row: 14, col: 0 };
    expect(maze.isWalkable(ghost)).toBe(true); // nosec precondition

    // WHEN
    const next = ai.nextMove(ghost);

    // THEN
    // a corridor tile, never a wall tile
    expect(maze.isWalkable(next)).toBe(true); // nosec
    expect(next).toEqual({ row: 14, col: 1 }); // nosec
  });
});
