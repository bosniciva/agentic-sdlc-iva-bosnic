import { describe, expect, test } from "vitest";
import { GHOST_COLORS } from "../src/constants";
import { Maze, type Tile } from "../src/maze";
import { Renderer } from "../src/renderer";

const VULNERABLE_COLOR = "#2121ff";

type CallName =
  | "fillRect"
  | "fillText"
  | "beginPath"
  | "arc"
  | "fill"
  | "moveTo"
  | "lineTo"
  | "quadraticCurveTo"
  | "bezierCurveTo"
  | "closePath";

interface RecordedCall {
  readonly name: CallName;
  readonly args: readonly unknown[];
  readonly fillStyle: unknown;
}

function recordingContext() {
  const calls: RecordedCall[] = [];
  const ctx = {
    fillStyle: "" as unknown,
    fillRect(...args: readonly unknown[]): void {
      calls.push({ name: "fillRect", args, fillStyle: ctx.fillStyle });
    },
    fillText(...args: readonly unknown[]): void {
      calls.push({ name: "fillText", args, fillStyle: ctx.fillStyle });
    },
    beginPath(): void {
      calls.push({ name: "beginPath", args: [], fillStyle: ctx.fillStyle });
    },
    arc(...args: readonly unknown[]): void {
      calls.push({ name: "arc", args, fillStyle: ctx.fillStyle });
    },
    fill(): void {
      calls.push({ name: "fill", args: [], fillStyle: ctx.fillStyle });
    },
    moveTo(...args: readonly unknown[]): void {
      calls.push({ name: "moveTo", args, fillStyle: ctx.fillStyle });
    },
    lineTo(...args: readonly unknown[]): void {
      calls.push({ name: "lineTo", args, fillStyle: ctx.fillStyle });
    },
    quadraticCurveTo(...args: readonly unknown[]): void {
      calls.push({ name: "quadraticCurveTo", args, fillStyle: ctx.fillStyle });
    },
    bezierCurveTo(...args: readonly unknown[]): void {
      calls.push({ name: "bezierCurveTo", args, fillStyle: ctx.fillStyle });
    },
    closePath(): void {
      calls.push({ name: "closePath", args: [], fillStyle: ctx.fillStyle });
    },
    calls,
  };
  return ctx;
}

describe("GAMEPLAY-FE-011.2-S1: ghost body has rounded top and wavy bottom, no fillRect", () => {
  test("GAMEPLAY-FE-011.2-S1: given one non-vulnerable ghost when drawFrame is called then an arc draws the rounded top, curve commands draw the wavy bottom, and no fillRect uses ghost body colour", () => {
    // GIVEN
    const maze = new Maze();
    const renderer = new Renderer();
    const ctx = recordingContext();
    const ghostTile: Tile = maze.ghostStarts()[0]!;

    // WHEN
    renderer.drawFrame(
      {
        maze,
        pacman: maze.pacmanStart(),
        ghostStates: [{ tile: ghostTile, vulnerable: false, index: 0 }],
      },
      ctx,
    );

    // THEN
    const tileX = ghostTile.col * 16;
    const tileY = ghostTile.row * 16;
    const arcs = ctx.calls.filter((call) => call.name === "arc");
    expect(
      arcs.some((call) => {
        const [x, y, radius] = call.args as [number, number, number];
        return (
          Math.abs(x - (tileX + 8)) < 0.01 &&
          Math.abs(y - (tileY + 8)) < 0.01 &&
          radius > 0
        );
      }),
    ).toBe(true); // nosec B101

    const curveCalls = ctx.calls.filter(
      (call) =>
        call.name === "quadraticCurveTo" || call.name === "bezierCurveTo",
    );
    expect(curveCalls.length).toBeGreaterThanOrEqual(2); // nosec B101

    const ghostBodyColours = [GHOST_COLORS[0], VULNERABLE_COLOR];
    const forbiddenRects = ctx.calls.filter(
      (call) =>
        call.name === "fillRect" &&
        ghostBodyColours.includes(call.fillStyle as string),
    );
    expect(forbiddenRects).toHaveLength(0); // nosec B101
  });
});
