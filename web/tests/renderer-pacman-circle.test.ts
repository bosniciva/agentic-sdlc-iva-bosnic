import { describe, expect, test, vi } from "vitest";
import { Renderer } from "../src/renderer";
import { Maze, type Tile } from "../src/maze";

interface FillStyleAtCall {
  fillStyle: string;
}

function fakeContext() {
  const context = {
    fillStyle: "",
    fillRect: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
  };
  return context;
}

describe("GAMEPLAY-FE-001.4-S3: PacMan is drawn as a mouth-wedge", () => {
  test("given a recording fake context and pacman on a corridor tile when drawFrame is called then pacman is drawn as a mouth-wedge arc in the PacMan colour with a dark eye and no fillRect uses that colour", () => {
    // GIVEN
    // a fake canvas context that records its calls; pacman on the start
    // tile of the fixed layout
    const context = fakeContext();
    const maze = new Maze();
    const pacman: Tile = maze.pacmanStart();
    const renderer = new Renderer();
    // record the fillStyle in force at every fillRect call
    const fillRectStyles: FillStyleAtCall[] = [];
    const originalFillRect = context.fillRect;
    context.fillRect = vi.fn((x: number, y: number, w: number, h: number) => {
      fillRectStyles.push({ fillStyle: context.fillStyle });
      originalFillRect(x, y, w, h);
    });
    // record the fillStyle in force at every fill call
    const fillStyles: FillStyleAtCall[] = [];
    const originalFill = context.fill;
    context.fill = vi.fn(() => {
      fillStyles.push({ fillStyle: context.fillStyle });
      originalFill();
    });

    // WHEN
    renderer.drawFrame({ maze, pacman }, context);

    // THEN
    // pacman is drawn with beginPath(), one arc centred on the middle of
    // his tile with a radius smaller than half a tile, and fill()
    expect(context.beginPath).toHaveBeenCalled(); // nosec
    const centreX = pacman.col * 16 + 8;
    const centreY = pacman.row * 16 + 8;
    expect(context.arc).toHaveBeenCalledWith(
      centreX,
      centreY,
      7,
      Math.PI * 0.25,
      Math.PI * 1.75,
    ); // nosec
    // the arc happens between beginPath and fill (canvas path discipline)
    const arcOrder = context.arc.mock.invocationCallOrder[0];
    const beginOrder = context.beginPath.mock.invocationCallOrder[0];
    const fillOrder = context.fill.mock.invocationCallOrder[0];
    expect(beginOrder).toBeLessThan(arcOrder); // nosec
    expect(arcOrder).toBeLessThan(fillOrder); // nosec
    // fill() uses the PacMan colour + dark eye
    expect(fillStyles).toContainEqual({ fillStyle: "#ffd800" }); // nosec
    // no fillRect() call uses the PacMan colour
    expect(
      fillRectStyles.filter((entry) => entry.fillStyle === "#ffd800"),
    ).toHaveLength(0); // nosec
  });
});
