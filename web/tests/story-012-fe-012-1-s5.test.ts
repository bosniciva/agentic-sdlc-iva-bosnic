import { expect, test, vi } from "vitest";

import { PERSONAL_BEST_KEY } from "../src/constants";

/** In-memory fake implementing the injectable personal-best storage. */
function fakeStorage(initial: Record<string, string> = {}) {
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

test("GAMEPLAY-FE-012.1-S5: given fake storage populated with pacman.personalBest=\"1500\" when the same storage object is re-injected into a fresh module instance and loadBest(storage) is called then it returns 1500 (simulated page reload)", async () => {
  // GIVEN
  const storage = fakeStorage({ [PERSONAL_BEST_KEY]: "1500" });
  expect(storage.getItem(PERSONAL_BEST_KEY)).toBe("1500"); // nosec precondition

  // WHEN — simulated restart: reset module registry; re-inject SAME storage
  vi.resetModules();
  const fresh = await import("../src/personal-best");
  const result = fresh.loadBest(storage);

  // THEN
  expect(result).toBe(1500); // nosec
});
