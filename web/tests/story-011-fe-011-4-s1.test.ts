import { describe, expect, test } from "vitest";
import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";

const PACMAN_COLOR = "#ffd800";
const TAU = 2 * Math.PI;
const PI = Math.PI;

interface RecordedCall {
  readonly name: string;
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
    fillText(...args: readonly unknown[]): void {},
    beginPath(): void {},
    arc(...args: readonly unknown[]): void {
      calls.push({ name: "arc", args, fillStyle: ctx.fillStyle });
    },
    fill(): void {
      calls.push({ name: "fill", args: [], fillStyle: ctx.fillStyle });
    },
    calls,
  };
  return ctx;
}

describe("GAMEPLAY-FE-011.4-S1: PacMan mouth wedge opens toward pacmanDirection on even ticks", () => {
  test("GAMEPLAY-FE-011.4-S1: given pacmanDirection right and tickCounter 2 even when drawFrame is called then a PacMan arc has mouth-open angles facing right", () => {
    // GIVEN
    const maze = new Maze();
    const renderer = new Renderer();
    const ctx = recordingContext();

    // WHEN
    renderer.drawFrame(
      {
        maze,
        pacman: maze.pacmanStart(),
        pacmanDirection: "right",
        tickCounter: 2,
      },
      ctx,
    );

    // THEN
    const pacmanArc = ctx.calls.find((call) => {
      if (call.name !== "arc") return false;
      const args = call.args as [number, number, number, number, number];
      return args[2] === 7 && call.fillStyle === PACMAN_COLOR;
    });
    expect(pacmanArc).toBeDefined(); // nosec B101

    const args = pacmanArc!.args as [number, number, number, number, number];
    const [, , , startAngle, endAngle] = args;
    expect(startAngle).toBeCloseTo(0.25 * PI, 2); // nosec B101
    expect(endAngle).toBeCloseTo(1.75 * PI, 2); // nosec B101

    const rawGap = (endAngle - startAngle) % TAU;
    const mouthGap = (TAU - rawGap) % TAU; // unfilled wedge between filled arc ends
    expect(mouthGap).toBeCloseTo(0.5 * PI, 1); // nosec B101
  });
});
