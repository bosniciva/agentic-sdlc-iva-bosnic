import { describe, expect, test } from "vitest";
import { MAZE_LAYOUT } from "../src/maze-layout";
import { Maze } from "../src/maze";
import { PELLET_COUNT, POWER_PELLET_COUNT } from "../src/constants";

describe("Maze layout counts (GAMEPLAY-FE-001.2 pinning)", () => {
  test("given the fixed layout when counted then pellet, power pellet and start tile counts match the constants", () => {
    // GIVEN
    // the fixed layout from web/src/maze-layout.ts
    const rows = MAZE_LAYOUT;
    const text = rows.join("");
    const maze = new Maze();

    // WHEN
    const pellets = [...text].filter((c) => c === ".").length;
    const powerPellets = [...text].filter((c) => c === "o").length;
    const ghostStarts = maze.ghostStarts();
    const pacmanStart = maze.pacmanStart();

    // THEN
    // every row is 28 columns, the grid is 31 rows
    expect(rows).toHaveLength(31); // nosec
    expect(rows.every((r) => r.length === 28)).toBe(true); // nosec
    // exactly PELLET_COUNT standard pellets
    expect(pellets).toBe(PELLET_COUNT); // nosec
    // exactly POWER_PELLET_COUNT power pellets
    expect(powerPellets).toBe(POWER_PELLET_COUNT); // nosec
    // four ghost start tiles, all walkable
    expect(ghostStarts).toHaveLength(4); // nosec
    expect(ghostStarts.every((t) => maze.isWalkable(t))).toBe(true); // nosec
    // one PacMan start tile, walkable
    expect(maze.isWalkable(pacmanStart)).toBe(true); // nosec
  });
});
