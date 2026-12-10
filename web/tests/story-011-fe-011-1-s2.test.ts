import { describe, expect, test } from "vitest";
import { GHOST_COLORS } from "../src/constants";
import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";

const VULNERABLE_COLOR = "#2121ff";

interface RecordedCall {
  readonly name: string;
  readonly fillStyle: unknown;
}

function recordingContext() {
  const calls: RecordedCall[] = [];
  const ctx = {
    fillStyle: "" as unknown,
    fillRect(): void {
      calls.push({ name: "fillRect", fillStyle: ctx.fillStyle });
    },
    fillText(): void {
      calls.push({ name: "fillText", fillStyle: ctx.fillStyle });
    },
    beginPath(): void {},
    arc(): void {},
    fill(): void {
      calls.push({ name: "fill", fillStyle: ctx.fillStyle });
    },
    calls,
  };
  return ctx;
}

describe("GAMEPLAY-FE-011.1-S2: vulnerable ghosts are drawn in vulnerable blue regardless of index", () => {
  test("GAMEPLAY-FE-011.1-S2: given all four ghosts vulnerable when drawFrame is called then every ghost body uses fillStyle #2121ff and none uses a normal GHOST_COLORS value", () => {
    // GIVEN
    const maze = new Maze();
    const renderer = new Renderer();
    const ctx = recordingContext();
    const ghostTiles = maze.ghostStarts();

    // WHEN
    renderer.drawFrame(
      {
        maze,
        pacman: maze.pacmanStart(),
        ghostStates: ghostTiles.map((tile) => ({ tile, vulnerable: true })),
      },
      ctx,
    );

    // THEN
    const drawingStyles = ctx.calls
      .filter((call) => call.name === "fill" || call.name === "fillRect")
      .map((call) => call.fillStyle);
    const vulnerableGhostDrawing = ctx.calls.filter(
      (call) =>
        (call.name === "fill" || call.name === "fillRect") &&
        call.fillStyle === VULNERABLE_COLOR,
    );
    expect(vulnerableGhostDrawing.length).toBeGreaterThanOrEqual(4); // nosec B101
    expect(drawingStyles.some((style) => GHOST_COLORS.includes(style as string))).toBe(false); // nosec B101
  });
});
