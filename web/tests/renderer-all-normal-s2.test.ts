/**
 * GAMEPLAY-FE-007.4-S2
 * With a GameState where every ghost is non-vulnerable, the Renderer draws
 * every ghost in its own per-index colour (GHOST_COLORS[ghost.index], per
 * GAMEPLAY-STORY-011) and none in vulnerable blue.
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

describe("GAMEPLAY-FE-007.4-S2: every non-vulnerable ghost uses its own index colour", () => {
  test("given all four ghosts non-vulnerable when drawFrame runs then every ghost fill uses GHOST_COLORS[ghost.index] and none is vulnerable blue", () => {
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

    // THEN — one own-colour fill per ghost tile
    for (let i = 0; i < ghostTiles.length; i++) {
      const matching = ctx.calls.filter(
        (c) => (c.type === "fillRect" || c.type === "fill") && c.style === GHOST_COLORS[i],
      );
      expect(matching.length).toBeGreaterThanOrEqual(1); // nosec B101
    }

    // THEN — no vulnerable blue ghost fill at all
    const blueFills = ctx.calls.filter(
      (c) => (c.type === "fillRect" || c.type === "fill") && c.style === VULNERABLE_COLOR,
    );
    expect(blueFills).toHaveLength(0); // nosec B101
  });
});
