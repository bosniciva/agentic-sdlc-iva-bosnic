import { expect, test } from "vitest";

import { PERSONAL_BEST_KEY } from "../src/constants";
import { loadBest, type PersonalBestStorage } from "../src/personal-best";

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

test("GAMEPLAY-FE-012.1-S1: given fake storage with no value at pacman.personalBest when loadBest(storage) is called then it returns 0", () => {
  // GIVEN
  const storage = fakeStorage(); // no value at PERSONAL_BEST_KEY
  expect(PERSONAL_BEST_KEY).toBe("pacman.personalBest"); // nosec — key pinned by Decision 1
  expect(storage.getItem(PERSONAL_BEST_KEY)).toBeNull(); // nosec precondition

  // WHEN
  const bestScore = loadBest(storage);

  // THEN
  expect(bestScore).toBe(0); // nosec
});
