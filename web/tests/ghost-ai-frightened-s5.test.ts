/**
 * GAMEPLAY-FE-007.3-S5
 * Frightened ghosts move at half speed: no movement on odd frames.
 */
import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";
import type { Tile } from "../src/maze";

const LAYOUT = ["#####", "#...#", "#.PB#", "#...#", "#####"];

describe("GAMEPLAY-FE-007.3-S5: frightened ghost stays still on odd frames", () => {
  test("given a vulnerable ghost on an odd frame when nextStep runs then it returns its current tile", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const ai = new GhostAI(maze, () => maze.pacmanStart(), () => null, () => 0);
    const B: Tile = { row: 2, col: 2 };

    // This layout has no 'G' tiles, so create ghost 0's state first; otherwise
    // makeVulnerable() has no state to mark and this test would pass vacuously.
    ai.nextStep(B, 0, 0);
    ai.makeVulnerable([B]);
    expect(ai.isVulnerableByIndex(0)).toBe(true); // nosec precondition

    // WHEN — frame 101 is odd
    const next = ai.nextStep(B, 0, 101);

    // THEN — half-speed rule: no movement on odd frames
    expect(next).toEqual(B); // nosec B101
  });
});
