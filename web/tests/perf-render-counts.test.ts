/**
 * PERF-RENDER-S1 (issue #15): game state shown outside the canvas
 * (score, lives, best, paused) must update only when the displayed values
 * change — never once per frame. Drive the real App for 600 ticks of
 * advance(); assert React renders of the HUD/leaderboard are at most the
 * number of distinct value changes. No docs edits; no new dependencies.
 */
import { expect, test, vi } from "vitest";

import { GameEngine } from "../src/game-engine";
import { GhostAI } from "../src/ghost-ai";
import { STEP_INTERVAL_MS } from "../src/constants";
import { renderApp } from "./helpers/render-app";
import type { FetchLike } from "../src/api-client";
import type { MiniNode } from "./helpers/minidom";

const TICKS = 600;

/** Counts real renders of the leaderboard screen (re-renders iff App re-renders, absent memoization). */
const renderCounters = vi.hoisted(() => ({ leaderboardRenders: 0 }));

vi.mock("../src/leaderboard-view", async (importOriginal) => {
  const orig = await importOriginal<typeof import("../src/leaderboard-view")>();
  const React = (await import("react")).default;
  return {
    ...orig,
    LeaderboardScreen(props: Parameters<typeof orig.LeaderboardScreen>[0]) {
      renderCounters.leaderboardRenders += 1;
      return React.createElement(orig.LeaderboardScreen, props);
    },
  };
});

interface DisplayedSnapshot {
  score: string;
  lives: string;
  best: string;
  paused: string;
}

function query(root: MiniNode, selector: string): MiniNode | null {
  return (root as unknown as { querySelector(s: string): MiniNode | null }).querySelector(selector);
}

function snapshot(root: MiniNode): DisplayedSnapshot {
  const pauseBtn = query(root, ".pause-btn");
  return {
    score: query(root, ".score")?.textContent ?? "",
    lives: query(root, ".lives")?.textContent ?? "",
    best: query(root, ".best-score")?.textContent ?? "",
    paused: pauseBtn?.textContent ?? "", // Pause/Resume label reflects paused; hidden at game over
  };
}

test("PERF-RENDER-S1: given the real App in play when advance() runs 600 ticks then React renders of the HUD/leaderboard are at most the number of distinct value changes (score, lives, best, paused), never once per frame", async () => {
  // GIVEN — real App wiring; ghosts held still so nothing resets; real engine
  const LEADERBOARD: FetchLike = async (input) =>
    String(input).includes("leaderboard")
      ? { status: 200, json: async () => [] }
      : { status: 200, json: async () => ({}) };

  vi.spyOn(GhostAI.prototype, "nextStep").mockImplementation((ghost) => ({ ...ghost }));
  vi.spyOn(GhostAI.prototype, "nextMove").mockImplementation((ghost) => ({ ...ghost }));

  let engineInstance: GameEngine | null = null;
  const originalAdvance = GameEngine.prototype.advance;
  vi.spyOn(GameEngine.prototype, "advance").mockImplementation(function (this: GameEngine, deltaMs: number) {
    engineInstance = this;
    originalAdvance.call(this, deltaMs);
  });
  const originalTick = GameEngine.prototype.tick;
  vi.spyOn(GameEngine.prototype, "tick").mockImplementation(function (this: GameEngine) {
    engineInstance = this;
    originalTick.call(this);
  });

  const { container, act } = await renderApp({ fetchImpl: LEADERBOARD });
  const root = container as unknown as MiniNode;

  const engine = engineInstance as unknown as GameEngine;
  expect(engine, "real engine captured").not.toBeNull(); // nosec

  // pacman moving tries to produce score changes; game kept in play
  const win = (globalThis as unknown as { window?: { dispatchEvent(e: { key: string }): void } }).window;
  win?.dispatchEvent({ key: "ArrowRight" });

  const rendersAtStart = renderCounters.leaderboardRenders;
  let previous = snapshot(root);
  let distinctValueChanges = 0;

  // WHEN — 600 ticks of advance() on the real engine (one tick = STEP_INTERVAL_MS)
  for (let i = 0; i < TICKS; i++) {
    await act(async () => { engine.advance(STEP_INTERVAL_MS); });
    const current = snapshot(root);
    if (
      current.score !== previous.score ||
      current.lives !== previous.lives ||
      current.best !== previous.best ||
      current.paused !== previous.paused
    ) {
      distinctValueChanges += 1;
      previous = current;
    }
  }

  const rendersDuringPlay = renderCounters.leaderboardRenders - rendersAtStart;

  // THEN — renders at most the number of distinct value changes; never 1 per frame
  expect(rendersDuringPlay, JSON.stringify({ rendersDuringPlay, distinctValueChanges })).toBeLessThanOrEqual(
    distinctValueChanges,
  ); // nosec
});
