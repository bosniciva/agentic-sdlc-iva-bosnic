import { describe, expect, test } from "vitest";
import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";

const GHOST_COLORS = ["#ff0000", "#ffb8ff", "#00ffff", "#ffb852"];

interface RecordedCall {
  readonly name: string;
  readonly args: readonly unknown[];
  readonly order: number;
}

function recordingContext() {
  const calls: RecordedCall[] = [];
  let order = 0;
  let currentStyle: unknown = "";
  const push = (name: string, args: readonly unknown[] = []): void => {
    calls.push({ name, args, order: order++ });
  };
  return {
    get fillStyle(): unknown {
      return currentStyle;
    },
    set fillStyle(value: unknown) {
      currentStyle = value;
      push("fillStyle", [value]);
    },
    fillRect(...args: readonly unknown[]): void {
      push("fillRect", args);
    },
    fillText(...args: readonly unknown[]): void {
      push("fillText", args);
    },
    beginPath(): void {
      push("beginPath");
    },
    arc(...args: readonly unknown[]): void {
      push("arc", args);
    },
    fill(): void {
      push("fill");
    },
    moveTo(...args: readonly unknown[]): void {
      push("moveTo", args);
    },
    lineTo(...args: readonly unknown[]): void {
      push("lineTo", args);
    },
    quadraticCurveTo(...args: readonly unknown[]): void {
      push("quadraticCurveTo", args);
    },
    calls,
  };
}

describe("GAMEPLAY-FE-011.2-S2: body fill colour is set and a fresh path is opened before ghost arcs", () => {
  test("GAMEPLAY-FE-011.2-S2: given ghost 1 non-vulnerable when drawFrame is called then fillStyle #ffb8ff is assigned before ghost 1 body arc and beginPath is called first", () => {
    // GIVEN
    const maze = new Maze();
    const renderer = new Renderer();
    const ctx = recordingContext();
    const ghostTile = maze.ghostStarts()[1]!;

    // WHEN
    renderer.drawFrame(
      {
        maze,
        pacman: maze.pacmanStart(),
        ghostStates: [{ tile: ghostTile, vulnerable: false, index: 1 }],
      },
      ctx,
    );

    // THEN
    const bodyArcIndex = ctx.calls.findIndex((call) => {
      if (call.name !== "arc") return false;
      const [x, y, radius] = call.args as [number, number, number];
      return (
        Math.abs(x - (ghostTile.col * 16 + 8)) < 0.01 &&
        Math.abs(y - (ghostTile.row * 16 + 8)) < 0.01 &&
        radius === 8
      );
    });
    expect(bodyArcIndex).toBeGreaterThanOrEqual(0); // nosec B101

    const beforeBodyArc = ctx.calls.slice(0, bodyArcIndex);
    expect(
      beforeBodyArc.some(
        (call) =>
          call.name === "fillStyle" && call.args[0] === GHOST_COLORS[1],
      ),
    ).toBe(true); // nosec B101
    const lastFillBeforeBody = [...beforeBodyArc]
      .reverse()
      .find((call) => call.name === "fill");
    const minOrder = lastFillBeforeBody?.order ?? -1;
    expect(
      beforeBodyArc.some(
        (call) => call.name === "beginPath" && call.order > minOrder,
      ),
    ).toBe(true); // nosec B101
  });
});
