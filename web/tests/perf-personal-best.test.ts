/**
 * PERF-RENDER-S3 (issue #15): personal best is read from storage once at
 * start and once after game over, then kept in React state. No reads on
 * every render or frame. Real App wiring; injected fake storage.
 */
import { expect, test, vi } from "vitest";

import { GameEngine } from "../src/game-engine";
import { GhostAI } from "../src/ghost-ai";
import { Scoring } from "../src/scoring";
import { STEP_INTERVAL_MS, PERSONAL_BEST_KEY } from "../src/constants";
import { renderApp } from "./helpers/render-app";
import type { PersonalBestStorage } from "../src/personal-best";
import type { FetchLike } from "../src/api-client";
import type { MiniElement } from "./helpers/minidom";

const TICKS = 600;

test("PERF-RENDER-S3: given stored best when playing then storage reads happen once at start + once after game over; no reads per render/frame; rendered Best reflects storage at game over", async () => {
  // GIVEN
  const store = new Map<string, string>([[PERSONAL_BEST_KEY, "800"]]);
  let bestKeyReads = 0;
  const storage: PersonalBestStorage = {
    getItem(key: string): string | null {
      if (key === PERSONAL_BEST_KEY) bestKeyReads += 1;
      return store.has(key) ? (store.get(key) as string) : null;
    },
    setItem(key: string, value: string): void { store.set(key, value); },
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

  const LEADERBOARD: FetchLike = async () => ({ status: 200, json: async () => [] });
  const { container, act } = await renderApp({ fetchImpl: LEADERBOARD, storage });
  const root = container as unknown as MiniElement;
  const engine = engineInstance as unknown as GameEngine;
  expect(engine).not.toBeNull(); // nosec

  // one read at start
  expect(bestKeyReads, "read once at start").toBe(1); // nosec
  expect((root.querySelector(".best-score") as MiniElement | null)?.textContent ?? "").toContain("Best: 800"); // nosec

  // storage changes externally before game over
  store.set(PERSONAL_BEST_KEY, "1500");

  // WHEN 600 ticks of play
  for (let i = 0; i < TICKS; i++) {
    await act(async () => { engine.advance(STEP_INTERVAL_MS); });
  }
  expect(bestKeyReads, "no reads per render/frame").toBe(1); // nosec

  // WHEN game over with final score 1200 (lower than stored 1500 at game-over read)
  vi.spyOn(Scoring.prototype, "isGameOver").mockReturnValue(true);
  vi.spyOn(Scoring.prototype, "finalScore").mockReturnValue(1200);
  await act(async () => { engine.advance(STEP_INTERVAL_MS); });

  // THEN one read at game over; state kept in React state from storage read
  expect(bestKeyReads, "read once at start + once after game over").toBe(2); // nosec
  expect((root.querySelector(".best-score") as MiniElement | null)?.textContent ?? "").toContain("Best: 1500"); // nosec
});
