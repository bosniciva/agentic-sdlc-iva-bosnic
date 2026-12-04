/**
 * GAMEPLAY-FE-007.3-S3
 * On the frame the mode changes to vulnerable, the no-reverse rule is lifted
 * for that frame only: the previous tile becomes a valid candidate again.
 *
 * Same layout as S1; the seeded RNG picks the first option (up, left, down,
 * right), so with no-reverse lifted it returns A.
 */
import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";
import type { Tile } from "../src/maze";

const LAYOUT = ["#####", "#PAB#", "#..C#", "#####"];

describe("GAMEPLAY-FE-007.3-S3: no-reverse lifted on the vulnerability transition frame", () => {
  test("given ghost moved from A to B and a power pellet is collected when nextStep runs then A is a valid candidate again", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const ai = new GhostAI(
      maze,
      () => maze.pacmanStart(),
      () => null,
      () => 0, // seeded: first candidate wins
    );
    const A: Tile = { row: 1, col: 2 };
    const B: Tile = { row: 1, col: 3 };

    // First step A -> PacMan records A as the previous tile.
    ai.nextStep(A, 0, 0);

    // WHEN — mode changes to vulnerable before the next step
    ai.makeVulnerable([A]);
    const next = ai.nextStep(B, 0, 2);

    // THEN — the previous tile A is a valid candidate and wins this seeded pick
    expect(next).toEqual(A); // nosec B101
  });
});
