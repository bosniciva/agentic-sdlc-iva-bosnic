/**
 * GAMEPLAY-FE-007.3-S4
 * Frightened movement picks a walkable direction uniformly at random from
 * an injectable seeded RNG, excluding the previous tile.
 *
 * Layout:
 *   #####
 *   #...#
 *   #.PB#   W=(2,1)  B=(2,2)  P=(2,3)  (N, S also walkable from B)
 *   #...#
 *   #####
 */
import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";
import type { Tile } from "../src/maze";

const LAYOUT = ["#####", "#...#", "#.PB#", "#...#", "#####"];

const W: Tile = { row: 2, col: 1 };
const B: Tile = { row: 2, col: 2 };
const P: Tile = { row: 2, col: 3 };

function frightenedStep(rng: () => number): Tile {
  const maze = new Maze(LAYOUT);
  const ai = new GhostAI(maze, () => maze.pacmanStart(), () => null, rng);
  // First step W -> B records W as the previous tile.
  ai.nextStep(W, 0, 0);
  ai.makeVulnerable([B]);
  // Odd frame: stays put but clears the mode-transition lift.
  ai.nextStep(B, 0, 1);
  // Even frame: a real frightened movement step.
  return ai.nextStep(B, 0, 2);
}

describe("GAMEPLAY-FE-007.3-S4: frightened movement is seeded and never reverses", () => {
  test("given a junction and a fixed seed when nextStep runs on an even frame then it never picks W and repeats the same tile", () => {
    // GIVEN — 0.4 of three allowed options (up, down, right) picks down; with W
    // wrongly included it would pick W.
    const seed = () => 0.4;

    // WHEN
    const first = frightenedStep(seed);
    const second = frightenedStep(seed);

    // THEN — deterministic from the seed and never the previous tile
    expect(first).toEqual(second); // nosec B101
    expect(first).toEqual({ row: 3, col: 2 }); // nosec B101
    expect(first).not.toEqual(W); // nosec B101
    expect([{ row: 1, col: 2 }, P, { row: 3, col: 2 }]).toContainEqual(first); // nosec B101
  });
});
