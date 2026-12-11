import { expect, test, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { APIClient } from "../src/api-client";
import { App, type AppProps } from "../src/App";
import { PERSONAL_BEST_KEY } from "../src/constants";
import {
  handleGameOver,
  loadBest,
  type PersonalBestStorage,
} from "../src/personal-best";

/** In-memory fake implementing the injectable personal-best storage. */
function fakeStorage(initial: Record<string, string> = {}): PersonalBestStorage & {
  data: Map<string, string>;
  setItemCalls: { key: string; value: string }[];
} {
  const data = new Map<string, string>(Object.entries(initial));
  const setItemCalls: { key: string; value: string }[] = [];
  return {
    data,
    setItemCalls,
    getItem(key: string): string | null {
      return data.has(key) ? (data.get(key) as string) : null;
    },
    setItem(key: string, value: string): void {
      setItemCalls.push({ key, value });
      data.set(key, value);
    },
  };
}

test("GAMEPLAY-STORY-012-S1: given fake storage with pacman.personalBest=\"800\" and the game ends with final score 1200 when the game-over handler runs then storage.setItem(\"pacman.personalBest\", \"1200\") has been called exactly once, the component renders Best: 1200, and 0 calls to APIClient.submitScore carry the personal best", () => {
  // GIVEN
  const storage = fakeStorage({ [PERSONAL_BEST_KEY]: "800" });
  const apiClient = new APIClient({ signIn: async () => "" });
  const submitScoreSpy = vi.spyOn(apiClient, "submitScore");
  let bestScore = loadBest(storage);
  expect(bestScore).toBe(800); // nosec precondition

  // WHEN
  bestScore = handleGameOver(storage, bestScore, 1200); // game ends, finalScore 1200

  // THEN
  expect(storage.setItemCalls).toEqual([
    { key: PERSONAL_BEST_KEY, value: "1200" }, // called exactly once, "1200"
  ]); // nosec
  expect(storage.setItemCalls).toHaveLength(1); // nosec
  expect(storage.setItemCalls[0]?.key).toBe("pacman.personalBest"); // nosec
  expect(storage.getItem(PERSONAL_BEST_KEY)).toBe("1200"); // nosec
  expect(bestScore).toBe(1200); // nosec

  // …component renders Best: 1200
  const html = renderToStaticMarkup(
    createElement<AppProps>(App, { apiClient, storage }),
  );
  expect(html.match(/<span class="best-score">/g) ?? []).toHaveLength(1); // nosec
  expect(html).toContain('<span class="best-score">Best: 1200</span>'); // nosec

  // …0 calls to APIClient.submitScore carry the personal best
  expect(submitScoreSpy).not.toHaveBeenCalled(); // nosec
  for (const call of submitScoreSpy.mock.calls) {
    expect(call).toHaveLength(2); // nosec — score + play time only; no personal best
  }
});
