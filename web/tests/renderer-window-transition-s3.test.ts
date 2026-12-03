/**
 * GAMEPLAY-FE-007.4-S3
 * The Renderer draws the frame-359 state (all vulnerable) in #2121ff and the
 * frame-360 state (all non-vulnerable) in #ff2121.
 */
import { describe, expect, test, vi } from "vitest";
import { Renderer } from "../src/renderer";
import { Maze } from "../src/maze";
import type { GameState } from "../src/renderer";

const LAYOUT = ["#......#"];
const VULNERABLE_COLOR = "#2121ff";
const GHOST_COLOR = "#ff2121";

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

function stateFor(maze: Maze, vulnerable: boolean): GameState {
  return {
    maze,
    pacman: { row: 0, col: 5 },
    ghostStates: ghostTiles.map((tile) => ({ tile, vulnerable })),
  };
}

describe("GAMEPLAY-FE-007.4-S3: blue during the window, red after", () => {
  test("given frame-359 ghosts vulnerable and frame-360 ghosts non-vulnerable when drawn in order then ghosts are #2121ff then #ff2121", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const renderer = new Renderer();
    const frame359 = makeCtx();
    const frame360 = makeCtx();

    // WHEN — draw the frame-359 state, then the frame-360 state
    renderer.drawFrame(stateFor(maze, true), frame359);
    renderer.drawFrame(stateFor(maze, false), frame360);

    // THEN — frame 359 draws every ghost blue
    const blue359 = frame359.calls.filter(
      (c) => c.type === "fillRect" && c.style === VULNERABLE_COLOR,
    );
    expect(blue359).toHaveLength(ghostTiles.length); // nosec B101
    expect(
      frame359.calls.filter((c) => c.type === "fillRect" && c.style === GHOST_COLOR),
    ).toHaveLength(0); // nosec B101

    // THEN — frame 360 draws every ghost red
    const red360 = frame360.calls.filter(
      (c) => c.type === "fillRect" && c.style === GHOST_COLOR,
    );
    expect(red360).toHaveLength(ghostTiles.length); // nosec B101
    expect(
      frame360.calls.filter((c) => c.type === "fillRect" && c.style === VULNERABLE_COLOR),
    ).toHaveLength(0); // nosec B101
  });
});
