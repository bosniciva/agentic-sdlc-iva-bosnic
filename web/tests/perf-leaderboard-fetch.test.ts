/**
 * PERF-RENDER-S2 (issue #15): no GET /api/leaderboard during play.
 * Exactly one on mount + one after a successful submit + one after New game
 * (GAMEPLAY-STORY-008). Real App wiring; fake fetch + fake sign-in.
 */
import { expect, test, vi } from "vitest";

import { GameEngine } from "../src/game-engine";
import { GhostAI } from "../src/ghost-ai";
import { Scoring } from "../src/scoring";
import { STEP_INTERVAL_MS } from "../src/constants";
import { renderApp } from "./helpers/render-app";
import { findButton, type MiniNode } from "./helpers/minidom";
import type { FetchLike } from "../src/api-client";

const TICKS = 600;
const LEADERBOARD_PATH = "/api/leaderboard";

test("PERF-RENDER-S2: given the real App in play when advance() runs 600 ticks then 0 GET /api/leaderboard; exactly one on mount + one after a successful submit + one after New game", async () => {
  // GIVEN
  let leaderboardGets = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (url.includes(LEADERBOARD_PATH) && method === "GET") leaderboardGets += 1;
    if (method === "POST") return { status: 201, json: async () => ({}) };
    if (url.includes("leaderboard")) return { status: 200, json: async () => [] };
    return { status: 200, json: async () => ({}) };
  };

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

  const { container, act } = await renderApp({ fetchImpl, signedIn: true });
  const root = container as unknown as MiniNode;
  const engine = engineInstance as unknown as GameEngine;
  expect(engine).not.toBeNull(); // nosec

  // exactly one on mount
  expect(leaderboardGets, "one leaderboard GET on mount").toBe(1); // nosec

  // WHEN 600 ticks of play
  for (let i = 0; i < TICKS; i++) {
    await act(async () => { engine.advance(STEP_INTERVAL_MS); });
  }

  // THEN no fetch during play
  expect(leaderboardGets, "0 leaderboard GETs during 600 ticks of play").toBe(1); // nosec

  // ---- trigger game over, submit successfully, then New game
  vi.spyOn(Scoring.prototype, "isGameOver").mockReturnValue(true);
  await act(async () => { engine.advance(STEP_INTERVAL_MS); });

  const beforeSubmit = leaderboardGets;
  const submit = findButton(root, "submit-score");
  expect(submit, "submit control present at game over").not.toBeNull(); // nosec
  await act(async () => { submit!.click(); });
  expect(leaderboardGets - beforeSubmit, "one leaderboard reload after a successful submit").toBe(1); // nosec

  const beforeNewGame = leaderboardGets;
  const newGame = findButton(root, "new-game-btn");
  expect(newGame, "New game control present").not.toBeNull(); // nosec
  await act(async () => { newGame!.click(); });
  expect(leaderboardGets - beforeNewGame, "one leaderboard reload after New game").toBe(1); // nosec

  expect(leaderboardGets, "total = mount + submit + new game").toBe(3); // nosec
});
