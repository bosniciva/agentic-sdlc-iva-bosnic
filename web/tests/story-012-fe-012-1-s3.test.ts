import { expect, test } from "vitest";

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

test("GAMEPLAY-FE-012.1-S3: given pacman.personalBest=\"800\" and bestScore = 800 when the game-over handler runs with finalScore 800 (equal) then again with finalScore 700 (lower) then storage.setItem is not called in either case and bestScore remains 800", () => {
  // GIVEN
  const storage = fakeStorage({ [PERSONAL_BEST_KEY]: "800" });
  let bestScore = loadBest(storage);
  expect(bestScore).toBe(800); // nosec precondition
  expect(storage.getItem(PERSONAL_BEST_KEY)).toBe("800"); // nosec precondition

  // WHEN — equal score
  bestScore = handleGameOver(storage, bestScore, 800);
  // … then lower score
  bestScore = handleGameOver(storage, bestScore, 700);

  // THEN
  expect(storage.setItemCalls).toEqual([]); // nosec — setItem not called in either case
  expect(bestScore).toBe(800); // nosec — bestScore remains 800
});
