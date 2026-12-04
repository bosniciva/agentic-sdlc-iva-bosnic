/**
 * GAMEPLAY-FE-007.1-S6
 * BFS tie-break: when two first steps yield paths of equal length,
 * the tie-break order up, left, down, right picks the winner.
 */
import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";

// Layout: open 7×7 grid, ghost at centre (3,3), PacMan at (1,1).
// Two equally short BFS paths exist from (3,3) to (1,1):
//   • go up first: (3,3)→(2,3)→(1,3)→(1,2)→(1,1)  length 4
//   • go left first: (3,3)→(3,2)→(2,2)→(1,2)→(1,1) length 4
// Up wins the tie-break, so the first step must be (2,3).
const LAYOUT = [
  "#########",
  "# P G   #",   // row 1: P at col 2, G0 at col 4
  "#       #",   // row 2: open corridor
  "#   G   #",   // row 3: G1 at col 4 (ghost chaser index 0 is at row1)
  "#       #",
  "#       #",
  "#       #",
  "#       #",
  "#########",
];

describe("GAMEPLAY-FE-007.1-S6: BFS tie-break up beats left", () => {
  test("given ghost at (3,4) and PacMan at (1,2) with equal BFS up and left paths when nextStep called then up wins", () => {
    // GIVEN
    // ghost0 at (1,4), ghost1 (chaser) at (3,4)
    // PacMan at (1,2)
    // From (3,4): up→(2,4)→(1,4)→(1,3)→(1,2) = 4 steps
    //            left→(3,3)→(2,3)→(1,3)→(1,2) = 4 steps
    // Tie-break: up beats left → first step is (2,4)
    const maze = new Maze(LAYOUT);
    const pacman = { row: 1, col: 2 };
    const ghostAI = new GhostAI(maze, () => pacman, () => null);

    const starts = maze.ghostStarts(); // [(1,4), (3,4)]
    const ghost1 = starts[1]!; // (3,4)

    // WHEN
    const next = ghostAI.nextStep(ghost1, 1, 0);

    // THEN — up wins the tie-break
    expect(next).toEqual({ row: 2, col: 4 }); // nosec B101
    expect(maze.isWalkable(next)).toBe(true);  // nosec B101
  });
});
