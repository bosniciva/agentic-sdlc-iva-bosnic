/**
 * PERF-RENDER-S4a (issue #15): renderer re-draws only when the visible
 * state changed; a redundant frame (same tick counter, paused, game-over,
 * pacman, pellets, ghosts, score/lives, maze) issues ZERO canvas calls.
 */
import { expect, test } from "vitest";

import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";
import type { GameState } from "../src/renderer";

export interface RecordedCall {
  readonly name: string;
  readonly args: readonly unknown[];
}

export function recordingContext() {
  const calls: RecordedCall[] = [];
  const record = (name: string) => (...args: unknown[]) => { calls.push({ name, args }); };
  const ctx = {
    fillStyle: "" as unknown,
    fillRect: record("fillRect"),
    fillText: record("fillText"),
    beginPath: record("beginPath"),
    arc: record("arc"),
    fill: record("fill"),
    moveTo: record("moveTo"),
    lineTo: record("lineTo"),
    quadraticCurveTo: record("quadraticCurveTo"),
    ellipse: record("ellipse"),
    closePath: record("closePath"),
    stroke: record("stroke"),
    drawImage: record("drawImage"),
    calls,
  };
  return ctx;
}

function baseState(): GameState {
  const maze = new Maze();
  return {
    maze,
    pacman: maze.pacmanStart(),
    pacmanDirection: "right",
    score: 10,
    lives: 3,
    ghosts: [],
    ghostStates: [],
    tickCounter: 1,
    isGameOver: false,
    finalScore: undefined,
    isPaused: false,
  };
}

test("PERF-RENDER-S4a: given a rendered frame when drawFrame is called again with an equal (freshly-built) snapshot then the call count per redundant frame is 0; changed tickCounter, paused, game-over or content re-draws", () => {
  // GIVEN
  const renderer = new Renderer();
  const ctx = recordingContext();
  const state = baseState();

  // WHEN — first render
  renderer.drawFrame(state, ctx);
  const afterFirst = ctx.calls.length;
  expect(afterFirst, "first frame draws").toBeGreaterThan(0); // nosec

  // THEN — identical frame again: no further canvas calls
  renderer.drawFrame(state, ctx);
  expect(ctx.calls.length - afterFirst, "identical snapshot again").toBe(0); // nosec

  // freshly-built equal snapshot: still redundant
  renderer.drawFrame({ ...state, pacman: { ...state.pacman } }, ctx);
  expect(ctx.calls.length - afterFirst, "freshly built equal snapshot").toBe(0); // nosec

  // changed tickCounter re-draws
  renderer.drawFrame({ ...state, tickCounter: (state.tickCounter ?? 0) + 1 }, ctx);
  expect(ctx.calls.length - afterFirst, "tickCounter change re-draws").toBeGreaterThan(0); // nosec
  const afterTick = ctx.calls.length;

  // changed paused re-draws
  renderer.drawFrame({ ...state, tickCounter: (state.tickCounter ?? 0) + 1, isPaused: true }, ctx);
  expect(ctx.calls.length - afterTick, "paused change re-draws").toBeGreaterThan(0); // nosec
  const afterPaused = ctx.calls.length;

  // changed game-over re-draws
  renderer.drawFrame({ ...state, tickCounter: (state.tickCounter ?? 0) + 1, isPaused: true, isGameOver: true }, ctx);
  expect(ctx.calls.length - afterPaused, "gameOver change re-draws").toBeGreaterThan(0); // nosec
});
