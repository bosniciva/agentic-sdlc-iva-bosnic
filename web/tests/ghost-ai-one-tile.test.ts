import { describe, expect, test, vi } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-003.1-S4: Ghost moves at most one tile per frame", () => {
  test("given a ghost on (5,5) and pacman far away when nextMove is called once then the returned tile is exactly one step away and no network call is made", () => {
    // GIVEN
    // a ghost on (5,5) and PacMan's tile far across the maze
    const fetchRecorder = vi.fn();
    globalThis.fetch = fetchRecorder as unknown as typeof fetch;
    const maze = new Maze();
    const pacman = { row: 29, col: 26 };
    const ai = new GhostAI(maze, () => pacman);
    const ghost = { row: 5, col: 5 };

    // WHEN
    const next = ai.nextMove(ghost);

    // THEN
    // adjacent: Manhattan distance exactly 1
    const steps = Math.abs(next.row - ghost.row) + Math.abs(next.col - ghost.col);
    expect(steps).toBe(1); // nosec
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
