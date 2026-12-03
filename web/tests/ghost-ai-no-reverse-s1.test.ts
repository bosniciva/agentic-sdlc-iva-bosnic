/**
 * GAMEPLAY-FE-007.3-S1
 * A ghost never steps back to the tile it came from when another walkable
 * BFS route exists.
 *
 * Layout (rows × cols):
 *   #####
 *   #PAB#   P=(1,1)  A=(1,2)  B=(1,3)
 *   #..C#   C=(2,3)
 *   #####
 * From B the shortest BFS route to PacMan is left through A; C is the
 * alternate first step.
 */
import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";
import type { Tile } from "../src/maze";

const LAYOUT = ["#####", "#PAB#", "#..C#", "#####"];

describe("GAMEPLAY-FE-007.3-S1: ghost does not reverse", () => {
  test("given ghost moved from A to B when nextStep runs then it takes C instead of stepping back to A", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const ai = new GhostAI(maze, () => maze.pacmanStart());
    const A: Tile = { row: 1, col: 2 };
    const B: Tile = { row: 1, col: 3 };

    // The first step A -> PacMan sets A as the ghost's previous tile.
    ai.nextStep(A, 0, 0);

    // WHEN — BFS from B toward PacMan would go back through A
    const next = ai.nextStep(B, 0, 1);

    // THEN — the no-reverse rule sends it to C instead
    expect(next).toEqual({ row: 2, col: 3 }); // nosec B101
    expect(next).not.toEqual(A); // nosec B101
  });
});
