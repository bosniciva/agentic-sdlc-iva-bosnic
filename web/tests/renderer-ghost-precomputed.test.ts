/**
 * PERF-RENDER-S4c (issue #15): ghost wavy-bottom points are precomputed
 * (relative quadratic curve points) and reused; per ghost per frame only
 * translation by the ghost origin happens. Rendered geometry is unchanged.
 */
import { expect, test } from "vitest";

import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";
import type { GameState } from "../src/renderer";

interface RecordedCall { readonly name: string; readonly args: readonly number[] }

function recordingContext() {
  const calls: RecordedCall[] = [];
  const ctx = {
    fillStyle: "" as unknown,
    fillRect(): void {},
    fillText(): void {},
    beginPath(): void {},
    arc(): void {},
    fill(): void {},
    moveTo(): void {},
    lineTo(): void {},
    quadraticCurveTo(...args: number[]): void { calls.push({ name: "quadraticCurveTo", args }); },
    ellipse(): void {},
    closePath(): void {},
    stroke(): void {},
    drawImage(): void {},
    calls,
  };
  return ctx;
}

test("PERF-RENDER-S4c: given a ghost at a known origin when rendered then its wavy-bottom quadraticCurveTo points match the precomputed relative points translated by the origin; output identical across frames", () => {
  // GIVEN
  const renderer = new Renderer();
  const maze = new Maze();
  const state: GameState = {
    maze,
    pacman: maze.pacmanStart(),
    tickCounter: 1,
    ghostStates: [{ tile: { row: 0, col: 0 }, vulnerable: false, direction: "left", index: 0 }],
  };

  // WHEN
  const ctx = recordingContext();
  renderer.drawFrame(state, ctx);

  // THEN — three wavy-bottom quadratics; relative points precomputed + origin (0,0)
  const quads = ctx.calls.filter((c) => c.name === "quadraticCurveTo").slice(0, 3);
  expect(quads).toHaveLength(3); // nosec

  const segmentWidth = 16 / 3;
  const bottomY = 16;
  const expected = [
    [ (16 - segmentWidth / 2), bottomY + 3, (16 - segmentWidth), bottomY ],
    [ (16 - segmentWidth - segmentWidth / 2), bottomY - 3, (16 - 2 * segmentWidth), bottomY ],
    [ (16 - 2 * segmentWidth - segmentWidth / 2), bottomY + 3, (16 - 3 * segmentWidth), bottomY ],
  ];
  for (let i = 0; i < 3; i++) {
    const actual = quads[i]!.args;
    for (let j = 0; j < 4; j++) {
      expect(actual[j], `point ${i} arg ${j}`).toBeCloseTo(expected[i]![j]!, 9); // nosec
    }
  }

  // output identical across frames (same pixels, reused precomputed points)
  const ctx2 = recordingContext();
  renderer.drawFrame({ ...state, tickCounter: 2 }, ctx2);
  const quads2 = ctx2.calls.filter((c) => c.name === "quadraticCurveTo").slice(0, 3);
  expect(quads2).toEqual(quads); // nosec
});
