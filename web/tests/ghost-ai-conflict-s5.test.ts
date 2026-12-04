/**
 * GAMEPLAY-FE-007.2-S5
 * If two ghosts compute the same next tile, the lower-index ghost takes it
 * and the higher-index ghost stays on its previous tile.
 */
import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";
import type { Tile } from "../src/maze";

describe("GAMEPLAY-FE-007.2-S5: same-tile conflict goes to the lower-index ghost", () => {
  test("given ghost0 and ghost1 both compute tile T when resolveConflicts runs then ghost0 gets T and ghost1 stays put", () => {
    // GIVEN
    const maze = new Maze();
    const ai = new GhostAI(maze, () => maze.pacmanStart());
    const ghost0: Tile = { row: 14, col: 12 };
    const ghost1: Tile = { row: 14, col: 13 };
    const target: Tile = { row: 13, col: 13 };

    // WHEN
    const resolved = ai.resolveConflicts(
      [ghost0, ghost1],
      [target, target],
    );

    // THEN — lower index wins the contested tile
    expect(resolved[0]).toEqual(target); // nosec B101
    expect(resolved[1]).toEqual(ghost1); // nosec B101
    expect(resolved[0]).not.toEqual(resolved[1]); // nosec B101
  });
});
