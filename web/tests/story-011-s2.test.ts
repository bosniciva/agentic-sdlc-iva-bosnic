import { describe, expect, test } from "vitest";
import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";

const PACMAN_COLOR = "#ffd800";
const DARK_EYE = "#333333";
const PI = Math.PI;
const TAU = 2 * Math.PI;

interface RecordedCall {
  readonly name: string;
  readonly args: readonly unknown[];
  readonly fillStyle: unknown;
  readonly order: number;
}

function recordingContext() {
  const calls: RecordedCall[] = [];
  let order = 0;
  const ctx = {
    fillStyle: "" as unknown,
    fillRect(...args: readonly unknown[]): void {
      calls.push({ name: "fillRect", args, fillStyle: ctx.fillStyle, order: order++ });
    },
    fillText(...args: readonly unknown[]): void {},
    beginPath(): void {},
    arc(...args: readonly unknown[]): void {
      calls.push({ name: "arc", args, fillStyle: ctx.fillStyle, order: order++ });
    },
    fill(): void {
      calls.push({ name: "fill", args: [], fillStyle: ctx.fillStyle, order: order++ });
    },
    calls,
  };
  return ctx;
}

function mouthGap(startAngle: number, endAngle: number): number {
  const rawGap = (endAngle - startAngle) % TAU;
  return (TAU - rawGap) % TAU;
}

describe("GAMEPLAY-STORY-011-S2: PacMan mouth wedge faces direction; mouth animates; eye present", () => {
  test("GAMEPLAY-STORY-011-S2: given pacmanDirection right and tickCounter 4 even when drawFrame runs then PacMan has an open mouth-wedge arc facing right and a separate dark eye arc+fill", () => {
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
        tickCounter: 4,
      },
      ctx,
    );

    // THEN — PacMan mouth arc
    const pacmanArc = ctx.calls.find((call) => {
      if (call.name !== "arc") return false;
      const args = call.args as [number, number, number, number, number];
      return args[2] === 7 && call.fillStyle === PACMAN_COLOR;
    });
    expect(pacmanArc).toBeDefined(); // nosec B101

    const pacmanArgs = pacmanArc!.args as [number, number, number, number, number];
    const startAngle = pacmanArgs[3];
    const endAngle = pacmanArgs[4];
    expect(mouthGap(startAngle, endAngle)).toBeGreaterThan(0); // nosec B101
    expect(startAngle).toBeCloseTo(0.25 * PI, 2); // nosec B101
    expect(endAngle).toBeCloseTo(1.75 * PI, 2); // nosec B101

    // THEN — additional dark eye arc + fill
    const eyeArc = ctx.calls.find(
      (call) => call.name === "arc" && call.fillStyle === DARK_EYE,
    );
    expect(eyeArc).toBeDefined(); // nosec B101
    expect(
      ctx.calls.some(
        (call) =>
          call.name === "fill" &&
          call.fillStyle === DARK_EYE &&
          eyeArc !== undefined &&
          call.order > eyeArc.order,
      ),
    ).toBe(true); // nosec B101
  });
});
