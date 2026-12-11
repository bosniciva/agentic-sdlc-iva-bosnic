/**
 * PERF-RENDER-S4e (issue #15): renderer per-tick canvas-call budget,
 * robust: WARM-UP round discarded, several measured rounds, per-position
 * MEDIAN across rounds ≤ budget; nothing weakened. Keep engine frame
 * budget (Q1) tests unchanged.
 */
import { expect, test } from "vitest";

import { installMiniDom } from "./helpers/minidom";
import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";
import type { GameState } from "../src/renderer";

/** Same stated per-tick canvas-call budget as PERF-RENDER-S4d. */
const RENDERER_CALLS_PER_TICK_BUDGET = 900;
const FRAMES = 60;
const WARMUP_ROUNDS = 1;
const ROUNDS = 7;

function recordingContext() {
  const calls: string[] = [];
  const record = (name: string) => () => { calls.push(name); };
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

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function buildBase(maze: Maze): GameState {
  return {
    maze,
    pacman: maze.pacmanStart(),
    score: 0,
    lives: 3,
    pacmanDirection: "right",
    ghostStates: maze.ghostStarts().map((tile, index) => ({ tile, vulnerable: false, direction: null, index })),
    isGameOver: false,
    isPaused: false,
  };
}

function runRound(): number[] {
  const renderer = new Renderer();
  const maze = new Maze();
  const ctx = recordingContext();
  const base = buildBase(maze);

  renderer.drawFrame({ ...base, tickCounter: 0 }, ctx); // warm frame (offscreen maze build)
  const perTick: number[] = [];
  for (let frame = 0; frame < FRAMES; frame++) {
    const before = ctx.calls.length;
    renderer.drawFrame({ ...base, tickCounter: frame + 1 }, ctx);
    perTick.push(ctx.calls.length - before);
  }
  return perTick;
}

test("PERF-RENDER-S4e: renderer per-tick canvas-call budget, robust: warm-up + several rounds + per-position median ≤ budget", () => {
  // GIVEN
  installMiniDom();

  // warm-up round (discarded): JIT + first-call noise + cache building
  for (let w = 0; w < WARMUP_ROUNDS; w++) runRound();

  // WHEN — several measured rounds
  const rounds: number[][] = [];
  for (let r = 0; r < ROUNDS; r++) rounds.push(runRound());

  // THEN — every measured frame processed
  expect(rounds.flat()).toHaveLength(FRAMES * ROUNDS); // nosec

  // per-position median across rounds
  const perTickMedian = Array.from({ length: FRAMES }, (_, i) =>
    median(rounds.map((round) => round[i]!)),
  );
  const worst = Math.max(...perTickMedian);
  expect(
    worst,
    `worst per-position median ${worst} < budget ${RENDERER_CALLS_PER_TICK_BUDGET}`,
  ).toBeLessThan(RENDERER_CALLS_PER_TICK_BUDGET); // nosec
});
