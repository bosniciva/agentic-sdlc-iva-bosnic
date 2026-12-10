/**
 * GAMEPLAY-STORY-007-S1 (Vitest E2E, no browser or canvas)
 * Real GameEngine + real GhostAI + real 31x28 maze.
 *
 * The AI's PacMan getter points at a distant tile so the ghosts leave the
 * box without a chase collision inside the first 5 ticks; this scenario
 * is about the staggered box release, not chasing. Tick 5: ghosts 0 and 1
 * are outside the house interior, ghosts 2 and 3 still wait.
 */
import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { GhostAI } from "../src/ghost-ai";
import {
  GHOST_COLORS,
  GHOST_RELEASE_TICKS,
  VULNERABLE_TICKS,
} from "../src/constants";
import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";
import { Scoring } from "../src/scoring";
import { fakeInput } from "./helpers/engine-deps";
import type { Tile } from "../src/maze";

const VULNERABLE_COLOR = "#2121ff";

function makeCtx() {
  const calls: { style: unknown; type: string }[] = [];
  let currentStyle: unknown = "";
  return {
    get fillStyle() { return currentStyle; },
    set fillStyle(v: unknown) { currentStyle = v; },
    fillRect: vi.fn().mockImplementation(() => {
      calls.push({ style: currentStyle, type: "fillRect" });
    }),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn().mockImplementation(() => {
      calls.push({ style: currentStyle, type: "fill" });
    }),
    calls,
  };
}

function ghostFillStyles(ctx: ReturnType<typeof makeCtx>): unknown[] {
  return ctx.calls
    .filter(
      (c) =>
        c.type === "fill" &&
        (c.style === VULNERABLE_COLOR ||
          GHOST_COLORS.includes(c.style as string)),
    )
    .map((c) => c.style);
}

const BOX_INTERIOR_TOP_ROW = 13;

describe("GAMEPLAY-STORY-007-S1: ghosts spread out after 5 ticks", () => {
  test("given a fresh game when 5 ticks run then ghosts 0 and 1 are out of the house on different tiles and ghosts 2 and 3 still wait", () => {
    // GIVEN — real maze, engine and AI; a distant chase target avoids a
    // PacMan collision during the 5-tick observation window.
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
    expect(GHOST_RELEASE_TICKS).toEqual([0, 4, 8, 12]); // nosec precondition

    // WHEN
    for (let tick = 1; tick <= 5; tick++) engine.tick();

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

    // THEN — no two ghosts share a tile at the end of tick 5
    const keys = tiles.map((t) => `${t.row},${t.col}`);
    expect(new Set(keys).size).toBe(tiles.length); // nosec B101
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GAMEPLAY-STORY-007-S2
// Frame convention: the engine increments its counter before moving PacMan,
// so a pellet on PacMan's next tile is collected on frame 1 and the window
// ends at frame 1 + VULNERABLE_TICKS (powerPelletFrame + VULNERABLE_TICKS).
// The wall at column 6 keeps the frightened ghosts away from PacMan; an eaten
// ghost would clear its own vulnerability and break this check.
// Row: # P o . . . # G G G G #
// ─────────────────────────────────────────────────────────────────────────────
describe("GAMEPLAY-STORY-007-S2: vulnerable ghosts return to per-index colours when the window ends", () => {
  test("given a power pellet collected and no ghost eaten when the window ends then the renderer draws every ghost in GHOST_COLORS[ghost.index] and no ghost blue for 10 more frames", () => {
    // GIVEN
    const maze = new Maze(["#Po...#GGGG#"]);
    const scoring = new Scoring();
    const renderer = new Renderer();
    const ctx = makeCtx();
    let engine: GameEngine;
    const ghostAI = new GhostAI(maze, () => engine.pacmanTile());

    engine = new GameEngine(
      maze,
      fakeInput("right"),
      { drawFrame: (state) => renderer.drawFrame(state, ctx) },
      scoring,
      ghostAI,
    );

    // tick 1 — PacMan collects the power pellet; all four ghosts vulnerable.
    engine.tick();
    expect([0, 1, 2, 3].every((i) => ghostAI.isVulnerableByIndex(i))).toBe(true); // nosec precondition

    // Run to frame VULNERABLE_TICKS: still inside the window.
    for (let frame = 2; frame <= VULNERABLE_TICKS; frame++) engine.tick();
    expect(ghostFillStyles(ctx).every((style) => style === VULNERABLE_COLOR)).toBe(true); // nosec precondition
    expect(ghostFillStyles(ctx)).toHaveLength(4 * VULNERABLE_TICKS); // nosec precondition

    // WHEN — frame VULNERABLE_TICKS + 1 ends the window and the Renderer draws it
    ctx.calls.length = 0;
    engine.tick();

    // THEN — all four ghosts are in their own per-index colour in that frame
    // (GAMEPLAY-STORY-011 replaces "#ff2121" with GHOST_COLORS[ghost.index])
    const endStyles = ghostFillStyles(ctx);
    expect(endStyles).toHaveLength(4); // nosec B101
    expect(
      endStyles.every((style, i) => style === GHOST_COLORS[i]),
    ).toBe(true); // nosec B101

    // WHEN — 10 further frames run
    ctx.calls.length = 0;
    for (let frame = 0; frame < 10; frame++) engine.tick();

    // THEN — no ghost is drawn blue in any of them
    const laterStyles = ghostFillStyles(ctx);
    expect(laterStyles).toHaveLength(4 * 10); // nosec B101
    expect(laterStyles.some((style) => style === VULNERABLE_COLOR)).toBe(false); // nosec B101
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GAMEPLAY-STORY-007-S3
// One-row corridor: # P ........... G . #
// PacMan stays at col 1, ghost 0 starts at col 13 on open floor, and the
// pellet at col 14 keeps the game from ending. Ten frames must each reduce
// the BFS distance and never put the ghost on a wall.
// ─────────────────────────────────────────────────────────────────────────────
describe("GAMEPLAY-STORY-007-S3: BFS guarantees progress", () => {
  test("given ghost 0 on an open corridor 10 frames from PacMan when the engine ticks 10 times then the BFS distance drops and the ghost never enters a wall", () => {
    // GIVEN
    const maze = new Maze(["#P...........G.#"]);
    const scoring = new Scoring();
    let engine: GameEngine;
    const ghostAI = new GhostAI(maze, () => engine.pacmanTile());
    engine = new GameEngine(
      maze,
      fakeInput(null),
      { drawFrame: () => {} },
      scoring,
      ghostAI,
    );

    const bfsDistance = (from: Tile, to: Tile): number => {
      const seen = new Set<string>([`${from.row},${from.col}`]);
      const queue = [{ tile: from, dist: 0 }];
      while (queue.length > 0) {
        const { tile, dist } = queue.shift()!;
        for (const [dr, dc] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) {
          const nb = { row: tile.row + dr!, col: tile.col + dc! };
          const key = `${nb.row},${nb.col}`;
          if (seen.has(key)) continue;
          if (!maze.isWalkable(nb)) continue;
          if (nb.row === to.row && nb.col === to.col) return dist + 1;
          seen.add(key);
          queue.push({ tile: nb, dist: dist + 1 });
        }
      }
      return Infinity;
    };

    const pacman = engine.pacmanTile();
    const startDistance = bfsDistance(engine.ghostTiles()[0]!, pacman);
    expect(startDistance).toBeGreaterThan(10); // nosec precondition

    // WHEN — 10 consecutive frames
    for (let frame = 0; frame < 10; frame++) {
      engine.tick();

      // THEN — ghost 0 is never on a wall
      expect(maze.isWalkable(engine.ghostTiles()[0]!)).toBe(true); // nosec B101
    }

    // THEN — BFS distance dropped by at least 1
    const endDistance = bfsDistance(engine.ghostTiles()[0]!, pacman);
    expect(endDistance).toBeLessThanOrEqual(startDistance - 1); // nosec B101
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GAMEPLAY-STORY-007-S4
// Both ghosts' only route to PacMan goes through the same tile T=(2,2):
//   row 0  #####
//   row 1  ##P##   PacMan (1,2), enclosed left/right/up
//   row 2  #G.G#   ghost 0 (2,1), ghost 1 (2,3), T = (2,2)
//   row 3  #####
// ─────────────────────────────────────────────────────────────────────────────
describe("GAMEPLAY-STORY-007-S4: two ghosts never share a tile", () => {
  test("given ghost 0 and ghost 1 both compute tile T when the engine resolves the frame then ghost 0 takes T and ghost 1 stays put", () => {
    // GIVEN
    const maze = new Maze(["#####", "##P##", "#G.G#", "#####"]);
    const scoring = new Scoring();
    let engine: GameEngine;
    const ghostAI = new GhostAI(maze, () => engine.pacmanTile());
    engine = new GameEngine(
      maze,
      fakeInput(null),
      { drawFrame: () => {} },
      scoring,
      ghostAI,
    );
    const T: Tile = { row: 2, col: 2 };
    const starts = engine.ghostTiles();
    expect(starts[0]).toEqual({ row: 2, col: 1 }); // nosec precondition
    expect(starts[1]).toEqual({ row: 2, col: 3 }); // nosec precondition

    // WHEN — one frame, in which both ghosts' BFS next step is T
    engine.tick();

    // THEN — the lower-index ghost moves to T and the higher-index one stays
    const tiles = engine.ghostTiles();
    expect(tiles[0]).toEqual(T); // nosec B101
    expect(tiles[1]).toEqual(starts[1]); // nosec B101

    // THEN — no two ghosts share a tile at the end of the frame
    expect(tiles[0]).not.toEqual(tiles[1]); // nosec B101
    expect(new Set(tiles.map((t) => `${t.row},${t.col}`)).size).toBe(tiles.length); // nosec B101
  });
});
