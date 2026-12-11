/**
 * GAMEPLAY-FE-007.4-S3
 * The Renderer draws the tick-47 state (all vulnerable) in #2121ff and the
 * tick-48 state (all non-vulnerable) in per-index GHOST_COLORS
 * (GAMEPLAY-STORY-011).
 */
import { describe, expect, test, vi } from "vitest";
import { Renderer } from "../src/renderer";
import { Maze } from "../src/maze";
import type { GameState } from "../src/renderer";
import { GHOST_COLORS } from "../src/constants";

const LAYOUT = ["#......#"];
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

const ghostTiles = [
  { row: 0, col: 1 },
  { row: 0, col: 2 },
  { row: 0, col: 3 },
  { row: 0, col: 4 },
];

function stateFor(maze: Maze, vulnerable: boolean): GameState {
  return {
    maze,
    pacman: { row: 0, col: 5 },
    ghostStates: ghostTiles.map((tile) => ({ tile, vulnerable })),
  };
}

describe("GAMEPLAY-FE-007.4-S3: blue during the window, per-index colours after", () => {
  test("given tick-47 ghosts vulnerable and tick-48 ghosts non-vulnerable when drawn in order then ghosts are #2121ff then GHOST_COLORS[ghost.index]", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const renderer = new Renderer();
    const tick47 = makeCtx();
    const tick48 = makeCtx();

    // WHEN — draw the tick-47 state, then the tick-48 state
    renderer.drawFrame(stateFor(maze, true), tick47);
    renderer.drawFrame(stateFor(maze, false), tick48);

    // THEN — tick 47 draws every ghost blue
    const blue47 = tick47.calls.filter(
      (c) => (c.type === "fillRect" || c.type === "fill") && c.style === VULNERABLE_COLOR,
    );
    expect(blue47).toHaveLength(ghostTiles.length); // nosec B101
    expect(
      tick47.calls.filter(
        (c) => (c.type === "fillRect" || c.type === "fill") && GHOST_COLORS.includes(c.style as string),
      ),
    ).toHaveLength(0); // nosec B101

    // THEN — tick 48 draws every ghost in its own per-index colour
    for (let i = 0; i < ghostTiles.length; i++) {
      const matching = tick48.calls.filter(
        (c) => (c.type === "fillRect" || c.type === "fill") && c.style === GHOST_COLORS[i],
      );
      expect(matching.length).toBeGreaterThanOrEqual(1); // nosec B101
    }
    expect(
      tick48.calls.filter((c) => (c.type === "fillRect" || c.type === "fill") && c.style === VULNERABLE_COLOR),
    ).toHaveLength(0); // nosec B101
  });
});
