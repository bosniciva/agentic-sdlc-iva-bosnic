import { expect, test } from "vitest";

import { APIClient } from "../src/api-client";
import { PERSONAL_BEST_KEY } from "../src/constants";
import { loadBest, type PersonalBestStorage } from "../src/personal-best";
import { findButton, type MiniNode } from "./helpers/minidom";
import { renderApp } from "./helpers/render-app";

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

test("GAMEPLAY-FE-012.1-S4: given pacman.personalBest=\"1000\" when New game is triggered (score 0, lives 3) and loadBest(storage) is called after reset then it returns 1000 and storage.setItem has not been called", async () => {
  // GIVEN
  const storage = fakeStorage({ [PERSONAL_BEST_KEY]: "1000" });
  const apiClient = new APIClient({ signIn: async () => "" });
  const { container, act } = await renderApp({
    apiClient,
    storage,
    fetchImpl: async () => ({ status: 200, json: async () => [] }),
  });
  expect(storage.getItem(PERSONAL_BEST_KEY)).toBe("1000"); // nosec precondition

  // WHEN — "New game" action; game state reset score 0, lives 3
  const newGame = findButton(container as unknown as MiniNode, "new-game-btn");
  expect(newGame).not.toBeNull(); // nosec — control exists
  await act(async () => {
    newGame?.click();
  });

  // THEN
  const result = loadBest(storage); // WHEN-in-story check on reset state
  expect(result).toBe(1000); // nosec
  expect(storage.setItemCalls).toEqual([]); // nosec — setItem not called
});
