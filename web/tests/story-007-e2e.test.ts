/**
 * GAMEPLAY-STORY-007-S1 (Vitest E2E, no browser or canvas)
 * Real GameEngine + real GhostAI + real 31x28 maze.
 *
 * The AI's PacMan getter points at a distant tile so the ghosts leave the
 * box without a chase collision inside the first 31 frames; this scenario
 * is about the staggered box release, not chasing. Frame 31: ghost 0 has
 * already left, ghost 1 has just reached the door (the door counts as
 * outside the house interior, rows 13-15), ghosts 2 and 3 still wait.
 */
import { describe, expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import { GhostAI, GHOST_RELEASE_FRAMES } from "../src/ghost-ai";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import { fakeInput } from "./helpers/engine-deps";
import type { Tile } from "../src/maze";

const BOX_INTERIOR_TOP_ROW = 13;

describe("GAMEPLAY-STORY-007-S1: ghosts spread out after 31 frames", () => {
  test("given a fresh game when 31 frames run then ghosts 0 and 1 are out of the house on different tiles and ghosts 2 and 3 still wait", () => {
    // GIVEN — real maze, engine and AI; a distant chase target avoids a
    // PacMan collision during the 31-frame observation window.
    const maze = new Maze();
    const scoring = new Scoring();
    const ghostAI = new GhostAI(maze, (): Tile => ({ row: 1, col: 26 }));
    const engine = new GameEngine(
      maze,
      fakeInput(null),
      { drawFrame: () => {} },
      scoring,
      ghostAI,
    );
    const starts = maze.ghostStarts();
    expect(GHOST_RELEASE_FRAMES).toEqual([0, 30, 60, 90]); // nosec precondition

    // WHEN
    for (let frame = 1; frame <= 31; frame++) engine.tick();

    // THEN — ghost 0 and ghost 1 are no longer on their start tiles and are
    // not inside the house interior
    const tiles = engine.ghostTiles();
    expect(tiles[0]).not.toEqual(starts[0]); // nosec B101
    expect(tiles[1]).not.toEqual(starts[1]); // nosec B101
    expect(tiles[0]!.row).toBeLessThan(BOX_INTERIOR_TOP_ROW); // nosec B101
    expect(tiles[1]!.row).toBeLessThanOrEqual(BOX_INTERIOR_TOP_ROW - 1); // nosec B101

    // THEN — ghost 0 and ghost 1 are on different tiles
    expect(tiles[0]).not.toEqual(tiles[1]); // nosec B101

    // THEN — ghosts 2 and 3 still wait on their start tiles
    expect(tiles[2]).toEqual(starts[2]); // nosec B101
    expect(tiles[3]).toEqual(starts[3]); // nosec B101

    // THEN — no two ghosts share a tile at the end of frame 31
    const keys = tiles.map((t) => `${t.row},${t.col}`);
    expect(new Set(keys).size).toBe(tiles.length); // nosec B101
  });
});
