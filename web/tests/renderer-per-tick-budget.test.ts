/**
 * PERF-RENDER-S4d (issue #15): per rendered tick, canvas-call count is
 * under a stated budget. Full pellets + four normal ghosts + score/lives;
 * static maze cached; one clear + one drawImage + pellets + pacman + ghosts
 * + text. Budget leaves headroom; original renderer (~1377) fails.
 */
import { expect, test } from "vitest";

import { installMiniDom } from "./helpers/minidom";
import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";
import type { GameState } from "../src/renderer";

/** Stated per-tick canvas-call budget (PERF-RENDER-S4d). */
export const RENDERER_CALLS_PER_TICK_BUDGET = 900;

interface RecordedCall { readonly name: string }

function recordingContext() {
  const calls: RecordedCall[] = [];
  const record = (name: string) => () => { calls.push({ name }); };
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

test("PERF-RENDER-S4d: given a full maze + four ghosts when one tick renders then canvas calls per tick are under RENDERER_CALLS_PER_TICK_BUDGET", () => {
  // GIVEN
  installMiniDom();
  const renderer = new Renderer();
  const maze = new Maze();
  const ctx = recordingContext();
  const base: GameState = {
    maze,
    pacman: maze.pacmanStart(),
    score: 0,
    lives: 3,
    pacmanDirection: "right",
    ghostStates: maze.ghostStarts().map((tile, index) => ({ tile, vulnerable: false, direction: null, index })),
    isGameOver: false,
    isPaused: false,
  };

  // WHEN — warm frame then one tick
  renderer.drawFrame({ ...base, tickCounter: 1 }, ctx);
  const beforeTick = ctx.calls.length;
  renderer.drawFrame({ ...base, tickCounter: 2 }, ctx);
  const perTick = ctx.calls.length - beforeTick;

  // THEN
  expect(perTick, `per-tick canvas calls ${perTick} < budget ${RENDERER_CALLS_PER_TICK_BUDGET}`).toBeLessThan(
    RENDERER_CALLS_PER_TICK_BUDGET,
  ); // nosec
});
