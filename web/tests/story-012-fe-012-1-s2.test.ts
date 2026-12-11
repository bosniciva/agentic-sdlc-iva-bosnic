import { expect, test } from "vitest";

import { PERSONAL_BEST_KEY } from "../src/constants";
import { saveBest, type PersonalBestStorage } from "../src/personal-best";

/** In-memory fake implementing the injectable personal-best storage. */
function fakeStorage(initial: Record<string, string> = {}): PersonalBestStorage & {
  data: Map<string, string>;
} {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    data,
    getItem(key: string): string | null {
      return data.has(key) ? (data.get(key) as string) : null;
    },
    setItem(key: string, value: string): void {
      data.set(key, value);
    },
  };
}

test("GAMEPLAY-FE-012.1-S2: given empty fake storage and bestScore = 0 when saveBest(storage, 500) is called then pacman.personalBest is stored as \"500\"", () => {
  // GIVEN
  const storage = fakeStorage(); // empty
  const bestScore = 0;
  expect(bestScore).toBe(0); // nosec precondition
  expect(storage.getItem(PERSONAL_BEST_KEY)).toBeNull(); // nosec precondition

  // WHEN
  saveBest(storage, 500);

  // THEN
  expect(storage.getItem(PERSONAL_BEST_KEY)).toBe("500"); // nosec
});
