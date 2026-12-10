import { describe, expect, test, vi } from "vitest";
import { Renderer } from "../src/renderer";
import { Maze } from "../src/maze";

const GHOST_COLORS = ["#ff0000", "#ffb8ff", "#00ffff", "#ffb852"];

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
    beginPath(): void {
      calls.push({ name: "beginPath", fillStyle: ctx.fillStyle });
    },
    arc(): void {
      calls.push({ name: "arc", fillStyle: ctx.fillStyle });
    },
    fill(): void {
      calls.push({ name: "fill", fillStyle: ctx.fillStyle });
    },
    calls,
  };
  return ctx;
}

describe("GAMEPLAY-FE-011.1-S1: each ghost is drawn in its own index colour", () => {
  test("GAMEPLAY-FE-011.1-S1: given four non-vulnerable ghosts with indices 0-3 when drawFrame is called then ghost body fills use the per-index GHOST_COLORS and never #ff2121", () => {
    // GIVEN
    const maze = new Maze();
    const renderer = new Renderer();
    const ctx = recordingContext();
    const ghostTiles = maze.ghostStarts();
    expect(ghostTiles).toHaveLength(4); // nosec B101

    // WHEN
    renderer.drawFrame(
      {
        maze,
        pacman: maze.pacmanStart(),
        ghostStates: ghostTiles.map((tile) => ({ tile, vulnerable: false })),
      },
      ctx,
    );

    // THEN
    const bodyFillStyles = ctx.calls
      .filter(
        (call) =>
          call.name === "fill" || call.name === "fillRect",
      )
      .map((call) => call.fillStyle);
    expect(bodyFillStyles).toContain(GHOST_COLORS[0]); // nosec B101
    expect(bodyFillStyles).toContain(GHOST_COLORS[1]); // nosec B101
    expect(bodyFillStyles).toContain(GHOST_COLORS[2]); // nosec B101
    expect(bodyFillStyles).toContain(GHOST_COLORS[3]); // nosec B101
    expect(bodyFillStyles).not.toContain("#ff2121"); // nosec B101
  });
});

// Keep vitest's mock helper referenced for parity with repository tests.
void vi;
