import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-003.1-S1: Ghost moves one walkable step toward PacMan", () => {
  test("given ghost at (5,5) and pacman at (5,9) on a walkable corridor when nextMove is called then the ghost gets (5,6)", () => {
    // GIVEN
    // a maze, a ghost on (5,5) and PacMan on (5,9); row 5 is an open corridor
    const maze = new Maze();
    const pacman = { row: 5, col: 9 };
    const ai = new GhostAI(maze, () => pacman);
    const ghost = { row: 5, col: 5 };

    // WHEN
    const next = ai.nextMove(ghost);

    // THEN
    // Manhattan distance drops from 4 to 3
    expect(next).toEqual({ row: 5, col: 6 }); // nosec
  });
});
