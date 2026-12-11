import { describe, expect, test } from "vitest";
import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";

const WHITE = "#ffffff";
const DARK_BLUE = "#0000bb";

interface RecordedCall {
  readonly name: string;
  readonly args: readonly unknown[];
  readonly fillStyle?: unknown;
  readonly strokeStyle?: unknown;
}

function recordingContext() {
  const calls: RecordedCall[] = [];
  const ctx = {
    fillStyle: "" as unknown,
    strokeStyle: "" as unknown,
    fillRect(...args: readonly unknown[]): void { calls.push({ name: "fillRect", args }); },
    fillText(...args: readonly unknown[]): void {},
    beginPath(): void {},
    arc(...args: readonly unknown[]): void { calls.push({ name: "arc", args, fillStyle: ctx.fillStyle }); },
    fill(): void { calls.push({ name: "fill", args: [], fillStyle: ctx.fillStyle }); },
    moveTo(...args: readonly unknown[]): void { calls.push({ name: "moveTo", args }); },
    lineTo(...args: readonly unknown[]): void { calls.push({ name: "lineTo", args }); },
    quadraticCurveTo(...args: readonly unknown[]): void { calls.push({ name: "quadraticCurveTo", args }); },
    ellipse(...args: readonly unknown[]): void { calls.push({ name: "ellipse", args, fillStyle: ctx.fillStyle }); },
    stroke(): void { calls.push({ name: "stroke", args: [], strokeStyle: ctx.strokeStyle }); },
    calls,
  };
  return ctx;
}

describe("GAMEPLAY-FE-011.1-S2: vulnerable ghosts have white eyes, no pupils, and a white zigzag mouth", () => {
  test("GAMEPLAY-FE-011.1-S2: given a vulnerable ghost when drawFrame is called then two white ellipses are drawn with no dark-blue pupils and a white zigzag mouth path replaces normal mouth and pupils", () => {
    // GIVEN
    const maze = new Maze();
    const renderer = new Renderer();
    const ctx = recordingContext();

    // WHEN
    renderer.drawFrame(
      {
        maze,
        pacman: maze.pacmanStart(),
        ghostStates: [{ tile: maze.ghostStarts()[0]!, vulnerable: true, index: 0 }],
      },
      ctx,
    );

    // THEN
    const sclera = ctx.calls.filter(
      (call) => call.name === "ellipse" && call.fillStyle === WHITE,
    );
    expect(sclera).toHaveLength(2); // nosec B101
    expect(ctx.calls.some((call) => call.fillStyle === DARK_BLUE)).toBe(false); // nosec B101

    const mouthStroke = ctx.calls.find(
      (call) => call.name === "stroke" && call.strokeStyle === WHITE,
    );
    expect(mouthStroke).toBeDefined(); // nosec B101

    const mouthStartIndex = ctx.calls.findIndex((call) => call.name === "moveTo");
    expect(mouthStartIndex).toBeGreaterThanOrEqual(0); // nosec B101
  });
});
