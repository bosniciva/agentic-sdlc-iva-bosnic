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

function pacmanArcAngles(tickCounter: number): { startAngle: number; endAngle: number } {
  const maze = new Maze();
  const renderer = new Renderer();
  const ctx = recordingContext();
  renderer.drawFrame(
    {
      maze,
      pacman: maze.pacmanStart(),
      pacmanDirection: "right",
      tickCounter,
    },
    ctx,
  );
  const pacmanArc = ctx.calls.find((call) => {
    if (call.name !== "arc") return false;
    const args = call.args as [number, number, number, number, number];
    return args[2] === 7 && call.fillStyle === PACMAN_COLOR;
  });
  expect(pacmanArc).toBeDefined(); // nosec B101
  const args = pacmanArc!.args as [number, number, number, number, number];
  return { startAngle: args[3], endAngle: args[4] };
}

function mouthGap(startAngle: number, endAngle: number): number {
  const rawGap = (endAngle - startAngle) % TAU;
  return (TAU - rawGap) % TAU;
}

describe("GAMEPLAY-FE-011.4-S2: mouth is narrower on odd ticks but still open", () => {
  test("GAMEPLAY-FE-011.4-S2: given pacmanDirection right and tickCounter 3 odd when drawFrame is called then PacMan mouth angular gap is non-zero and less than 0.15π", () => {
    // GIVEN
    const tickCounter = 3;

    // WHEN
    const { startAngle, endAngle } = pacmanArcAngles(tickCounter);

    // THEN
    const gap = mouthGap(startAngle, endAngle);
    expect(gap).toBeGreaterThan(0); // nosec B101
    expect(gap).toBeLessThan(0.15 * PI); // nosec B101
  });
});
