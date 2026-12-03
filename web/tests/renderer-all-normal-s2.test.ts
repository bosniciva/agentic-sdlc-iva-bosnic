/**
 * GAMEPLAY-FE-007.4-S2
 * With a GameState where every ghost is non-vulnerable, the Renderer draws
 * every ghost in #ff2121 and no ghost in #2121ff.
 */
import { describe, expect, test, vi } from "vitest";
import { Renderer } from "../src/renderer";
import { Maze } from "../src/maze";
import type { GameState } from "../src/renderer";

const LAYOUT = ["#......#"];
const VULNERABLE_COLOR = "#2121ff";
const GHOST_COLOR = "#ff2121";
const TILE_SIZE = 16;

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
    fill: vi.fn(),
    calls,
  };
}

const ghostTiles = [
  { row: 0, col: 1 },
  { row: 0, col: 2 },
  { row: 0, col: 3 },
  { row: 0, col: 4 },
];

describe("GAMEPLAY-FE-007.4-S2: every non-vulnerable ghost is drawn red", () => {
  test("given all four ghosts non-vulnerable when drawFrame runs then every ghost fill is #ff2121 and none is #2121ff", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const renderer = new Renderer();
    const ctx = makeCtx();
    const state: GameState = {
      maze,
      pacman: { row: 0, col: 5 },
      ghostStates: ghostTiles.map((tile) => ({ tile, vulnerable: false })),
    };

    // WHEN
    renderer.drawFrame(state, ctx);

    // THEN — one red fill per ghost tile
    const redGhostFills = ctx.calls.filter(
      (c) => c.type === "fillRect" && c.style === GHOST_COLOR,
    );
    expect(redGhostFills).toHaveLength(ghostTiles.length); // nosec B101

    // THEN — no blue ghost fill at all
    const blueFills = ctx.calls.filter(
      (c) => c.type === "fillRect" && c.style === VULNERABLE_COLOR,
    );
    expect(blueFills).toHaveLength(0); // nosec B101
  });
});
