import { describe, expect, test } from "vitest";
import { GHOST_COLORS } from "../src/constants";
import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";

const VULNERABLE_COLOR = "#2121ff";
const GHOST_BODY_COLOURS = [...GHOST_COLORS, VULNERABLE_COLOR];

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
    arc(): void {
      calls.push({ name: "arc", fillStyle: ctx.fillStyle });
    },
    fill(): void {
      calls.push({ name: "fill", fillStyle: ctx.fillStyle });
    },
    moveTo(): void {},
    lineTo(): void {},
    quadraticCurveTo(): void {},
    ellipse(): void {
      calls.push({ name: "ellipse", fillStyle: ctx.fillStyle });
    },
    calls,
  };
  return ctx;
}

function bodyFillStyles(ctx: ReturnType<typeof recordingContext>): unknown[] {
  return ctx.calls
    .filter(
      (call) =>
        call.name === "fill" &&
        GHOST_BODY_COLOURS.includes(call.fillStyle as string),
    )
    .map((call) => call.fillStyle);
}

function allDrawingStyles(ctx: ReturnType<typeof recordingContext>): unknown[] {
  return ctx.calls
    .filter((call) => call.name === "fill" || call.name === "fillRect")
    .map((call) => call.fillStyle);
}

describe("GAMEPLAY-STORY-011-S1: each ghost uses its own colour; vulnerable blue; returns to own colour after window", () => {
  test("GAMEPLAY-STORY-011-S1: given ghost 0 normal, ghost 2 vulnerable, all ghosts present before tick 48 and all non-vulnerable at tick 48 when drawFrame runs then per-index colours and vulnerable blue are correct and #ff2121 is never used", () => {
    // GIVEN
    const maze = new Maze();
    const renderer = new Renderer();
    const ghostTiles = maze.ghostStarts();

    const beforeCtx = recordingContext();
    const beforeState = {
      maze,
      pacman: maze.pacmanStart(),
      tickCounter: 47,
      ghostStates: ghostTiles.map((tile, index) => ({
        tile,
        vulnerable: index === 2,
        direction: null,
        index,
      })),
    };

    const afterCtx = recordingContext();
    const afterState = {
      ...beforeState,
      tickCounter: 48,
      ghostStates: ghostTiles.map((tile, index) => ({
        tile,
        vulnerable: false,
        direction: null,
        index,
      })),
    };

    // WHEN — draw before tick 48, then again after vulnerability has ended
    renderer.drawFrame(beforeState, beforeCtx);
    renderer.drawFrame(afterState, afterCtx);

    // THEN
    const beforeBody = bodyFillStyles(beforeCtx);
    expect(beforeBody[0]).toBe(GHOST_COLORS[0]); // nosec B101
    expect(beforeBody[2]).toBe(VULNERABLE_COLOR); // nosec B101
    expect(beforeBody[0]).toBe("#ff0000"); // nosec B101
    expect(beforeBody[2]).not.toBe(GHOST_COLORS[2]); // nosec B101

    const afterBody = bodyFillStyles(afterCtx);
    expect(afterBody[2]).toBe(GHOST_COLORS[2]); // nosec B101
    expect(afterBody[2]).toBe("#00ffff"); // nosec B101
    expect(afterBody[0]).toBe(GHOST_COLORS[0]); // nosec B101
    expect(afterBody[1]).toBe(GHOST_COLORS[1]); // nosec B101
    expect(afterBody[3]).toBe(GHOST_COLORS[3]); // nosec B101

    expect(allDrawingStyles(beforeCtx)).not.toContain("#ff2121"); // nosec B101
    expect(allDrawingStyles(afterCtx)).not.toContain("#ff2121"); // nosec B101
  });
});
