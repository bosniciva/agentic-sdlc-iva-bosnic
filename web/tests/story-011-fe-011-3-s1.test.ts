import { describe, expect, test } from "vitest";
import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";

const WHITE = "#ffffff";
const DARK_BLUE = "#0000bb";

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
    ellipse(...args: readonly unknown[]): void {
      calls.push({ name: "ellipse", args, fillStyle: ctx.fillStyle });
    },
    calls,
  };
  return ctx;
}

describe("GAMEPLAY-FE-011.3-S1: non-vulnerable ghosts have two white eyes and two dark-blue pupils", () => {
  test("GAMEPLAY-FE-011.3-S1: given one non-vulnerable ghost with direction right when drawFrame is called then exactly two white ellipses and two dark-blue pupils are drawn for that ghost", () => {
    // GIVEN
    const maze = new Maze();
    const renderer = new Renderer();
    const ctx = recordingContext();
    const ghostTile = maze.ghostStarts()[0]!;

    // WHEN
    renderer.drawFrame(
      {
        maze,
        pacman: maze.pacmanStart(),
        ghostStates: [
          {
            tile: ghostTile,
            vulnerable: false,
            direction: "right",
            index: 0,
          },
        ],
      },
      ctx,
    );

    // THEN
    const whiteSclera = ctx.calls.filter(
      (call) => call.name === "ellipse" && call.fillStyle === WHITE,
    );
    expect(whiteSclera).toHaveLength(2); // nosec B101

    const darkBluePupils = ctx.calls.filter(
      (call) =>
        (call.name === "arc" || call.name === "ellipse") &&
        call.fillStyle === DARK_BLUE,
    );
    expect(darkBluePupils).toHaveLength(2); // nosec B101
  });
});
