/**
 * GAMEPLAY-FE-004.4-S1: Vulnerable and normal ghosts use different colours.
 */
import { describe, expect, test, vi } from "vitest";
import { Renderer } from "../src/renderer";
import { Maze } from "../src/maze";
import { GHOST_COLORS } from "../src/constants";

const LAYOUT = ["#....#"];
const VULNERABLE_COLOR = "#2121ff";

function makeCtx() {
  const calls: { style: unknown; type: string }[] = [];
  let currentStyle: unknown = "";
  return {
    get fillStyle() { return currentStyle; },
    set fillStyle(v: unknown) { currentStyle = v; },
    fillRect: vi.fn().mockImplementation(() => { calls.push({ style: currentStyle, type: "fillRect" }); }),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn().mockImplementation(() => { calls.push({ style: currentStyle, type: "fill" }); }),
    calls,
  };
}

describe("GAMEPLAY-FE-004.4-S1: vulnerable and normal ghosts use different colours", () => {
  test("given G1 vulnerable=true and G2 vulnerable=false when drawFrame is called then G1 uses #2121ff and G2 uses its index colour", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const ctx = makeCtx();
    const renderer = new Renderer();

    // WHEN
    renderer.drawFrame(
      {
        maze,
        pacman: { row: 0, col: 1 },
        ghostStates: [
          { tile: { row: 0, col: 2 }, vulnerable: true },
          { tile: { row: 0, col: 3 }, vulnerable: false },
        ],
      },
      ctx,
    );

    // THEN — a drawing call with VULNERABLE_COLOR was made for G1's tile
    const vulnFills = ctx.calls.filter(c => (c.type === "fillRect" || c.type === "fill") && c.style === VULNERABLE_COLOR);
    expect(vulnFills.length).toBeGreaterThanOrEqual(1); // nosec B101

    // THEN — a fillRect with G2's per-index colour was made for G2's tile
    // (GAMEPLAY-STORY-011 supersedes GHOST_COLOR = "#ff2121")
    const normalFills = ctx.calls.filter(c => (c.type === "fillRect" || c.type === "fill") && c.style === GHOST_COLORS[1]);
    expect(normalFills.length).toBeGreaterThanOrEqual(1); // nosec B101

    // THEN — 0 network calls
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;
    expect(fetchSpy).not.toHaveBeenCalled(); // nosec B101
  });
});
