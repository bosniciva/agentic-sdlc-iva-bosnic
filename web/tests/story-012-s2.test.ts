import { expect, test } from "vitest";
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

test("GAMEPLAY-STORY-012-S2: given fake storage with pacman.personalBest=\"800\" and the game ends with finalScore 800 (equal) or lower when the game-over handler runs then storage.setItem has not been called, bestScore remains 800, and the component renders Best: 800", () => {
  // GIVEN
  const storage = fakeStorage({ [PERSONAL_BEST_KEY]: "800" });
  let bestScore = loadBest(storage);
  expect(bestScore).toBe(800); // nosec precondition
  expect(storage.getItem(PERSONAL_BEST_KEY)).toBe("800"); // nosec precondition

  // WHEN — equal score
  bestScore = handleGameOver(storage, bestScore, 800);
  // …then lower score
  bestScore = handleGameOver(storage, bestScore, 700);

  // THEN
  expect(storage.setItemCalls).toEqual([]); // nosec — setItem not called
  expect(storage.setItemCalls).toHaveLength(0); // nosec
  expect(storage.getItem(PERSONAL_BEST_KEY)).toBe("800"); // nosec
  expect(bestScore).toBe(800); // nosec — bestScore remains 800

  // …component still renders Best: 800
  const apiClient = new APIClient({ signIn: async () => "" });
  const html = renderToStaticMarkup(
    createElement<AppProps>(App, { apiClient, storage }),
  );
  expect(html.match(/<span class="best-score">/g) ?? []).toHaveLength(1); // nosec
  expect(html).toContain('<span class="best-score">Best: 800</span>'); // nosec
});
