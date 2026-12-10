/**
 * PERF-RENDER-S4b (issue #15): the static maze (background + walls) is
 * painted to an offscreen canvas ONCE and reused per frame with drawImage;
 * per frame no wall fillRect is re-issued; the offscreen canvas is reused
 * across ticks on the same renderer. Visuals unchanged.
 */
import { expect, test, vi } from "vitest";

import { installMiniDom } from "./helpers/minidom";
import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";
import type { GameState } from "../src/renderer";

const WALL_COLOR = "#1e2a78";

interface RecordedCall {
  readonly name: string;
  readonly args: readonly unknown[];
  readonly fillStyle: unknown;
}

function recordingContext() {
  const calls: RecordedCall[] = [];
  const ctx = {
    fillStyle: "" as unknown,
    fillRect(...args: unknown[]): void { calls.push({ name: "fillRect", args, fillStyle: ctx.fillStyle }); },
    fillText(): void {},
    beginPath(): void {},
    arc(): void {},
    fill(): void {},
    moveTo(): void {},
    lineTo(): void {},
    quadraticCurveTo(): void {},
    ellipse(): void {},
    closePath(): void {},
    stroke(): void {},
    drawImage(...args: unknown[]): void { calls.push({ name: "drawImage", args, fillStyle: ctx.fillStyle }); },
    calls,
  };
  return ctx;
}

function stateFor(maze: Maze, tickCounter: number): GameState {
  return { maze, pacman: maze.pacmanStart(), tickCounter, score: 0, lives: 3 };
}

test("PERF-RENDER-S4b: given a renderer when consecutive ticks render then the static maze is built once offscreen and reused via drawImage; no per-frame wall fillRect", () => {
  // GIVEN
  const document = installMiniDom();
  const createElementSpy = vi.spyOn(document, "createElement");
  const renderer = new Renderer();
  const maze = new Maze();
  const ctx = recordingContext();

  // WHEN — several ticks
  renderer.drawFrame(stateFor(maze, 1), ctx);
  const afterFirstTick = ctx.calls.length;
  renderer.drawFrame(stateFor(maze, 2), ctx);
  renderer.drawFrame(stateFor(maze, 3), ctx);

  // THEN — per frame: clear + drawImage; never re-paint walls
  const wallRects = ctx.calls.filter(
    (c) => c.name === "fillRect" && c.fillStyle === WALL_COLOR,
  );
  expect(wallRects, "no per-frame wall fillRect on the main canvas").toHaveLength(0); // nosec

  const drawImages = ctx.calls.filter((c) => c.name === "drawImage");
  expect(drawImages.length, "one drawImage per rendered frame").toBe(3); // nosec
  // always the same offscreen canvas, at (0,0)
  const source = drawImages[0]!.args[0];
  expect(drawImages.every((c) => c.args[0] === source)).toBe(true); // nosec
  expect(drawImages.every((c) => c.args[1] === 0 && c.args[2] === 0)).toBe(true); // nosec

  // per-frame fillRect on the main canvas is just the void clear
  const fillRectsAfterFirstTick = ctx.calls.slice(afterFirstTick).filter((c) => c.name === "fillRect");
  expect(fillRectsAfterFirstTick.length, "only the background clear per frame").toBeLessThan(10); // nosec

  // offscreen canvas created once
  const offscreen = createElementSpy.mock.calls.filter((c) => String(c[0]).toLowerCase() === "canvas");
  expect(offscreen.length, "exactly one offscreen canvas created").toBe(1); // nosec
});
