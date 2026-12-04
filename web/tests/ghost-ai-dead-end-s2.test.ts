/**
 * GAMEPLAY-FE-007.3-S2
 * A ghost may step back to its previous tile when that is the only
 * walkable neighbour (a dead end).
 *
 * Layout:
 *   #####
 *   #AB##   A=(1,1)  B=(1,2) — B's only walkable neighbour is A
 *   #.#.#
 *   #P..#   P=(3,1), reachable only through A
 *   #####
 */
import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";
import type { Tile } from "../src/maze";

const LAYOUT = ["#####", "#AB##", "#.#.#", "#P..#", "#####"];

describe("GAMEPLAY-FE-007.3-S2: ghost may reverse at a dead end", () => {
  test("given ghost moved from A to a dead-end B when nextStep runs then it reverses to A as the only walkable move", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const ai = new GhostAI(maze, () => maze.pacmanStart());
    const A: Tile = { row: 1, col: 1 };
    const B: Tile = { row: 1, col: 2 };

    // Set the previous tile: A -> the corridor below A.
    ai.nextStep(A, 0, 0);

    // WHEN — B has no walkable neighbour other than A
    const next = ai.nextStep(B, 0, 1);

    // THEN — reversal is allowed because it is the only option
    expect(next).toEqual(A); // nosec B101
    expect(maze.isWalkable(next)).toBe(true); // nosec B101
  });
});
