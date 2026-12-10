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
    fillText(): void {},
    beginPath(): void {},
    arc(): void {},
    fill(): void {
      calls.push({ name: "fill", fillStyle: ctx.fillStyle });
    },
    calls,
  };
  return ctx;
}

describe("GAMEPLAY-FE-011.1-S3: ghosts return to their own index colour after vulnerability ends", () => {
  test("GAMEPLAY-FE-011.1-S3: given tick-47 all vulnerable and tick-48 all non-vulnerable when drawFrame is called with tick-48 then each ghost uses its per-index colour", () => {
    // GIVEN
    const maze = new Maze();
    const renderer = new Renderer();
    const tick47 = recordingContext();
    const tick48 = recordingContext();
    const ghostTiles = maze.ghostStarts();

    // GIVEN — tick 47: every ghost vulnerable
    renderer.drawFrame(
      {
        maze,
        pacman: maze.pacmanStart(),
        ghostStates: ghostTiles.map((tile, index) => ({
          tile,
          vulnerable: true,
          index,
        })),
      },
      tick47,
    );

    // WHEN — tick 48: Game Engine has cleared vulnerability
    renderer.drawFrame(
      {
        maze,
        pacman: maze.pacmanStart(),
        ghostStates: ghostTiles.map((tile, index) => ({
          tile,
          vulnerable: false,
          index,
        })),
      },
      tick48,
    );

    // THEN
    for (let i = 0; i < ghostTiles.length; i++) {
      const matching = tick48.calls.filter(
        (call) =>
          (call.name === "fill" || call.name === "fillRect") &&
          call.fillStyle === GHOST_COLORS[i],
      );
      expect(matching.length).toBeGreaterThanOrEqual(1); // nosec B101
    }
    expect(
      tick48.calls.some(
        (call) =>
          (call.name === "fill" || call.name === "fillRect") &&
          call.fillStyle === VULNERABLE_COLOR,
      ),
    ).toBe(false); // nosec B101
  });
});
