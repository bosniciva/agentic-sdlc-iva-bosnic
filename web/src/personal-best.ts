import { PERSONAL_BEST_KEY } from "./constants";

/**
 * GAMEPLAY-STORY-012: personal best final score, stored locally in
 * injectable storage. No network; never sent to the API. Storage errors
 * are swallowed; the game and the score-submit flow are unaffected.
 */

/** Minimal injectable storage (a subset of `Storage`, e.g. `window.localStorage`). */
export interface PersonalBestStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Reads the stored personal best. Returns `0` when the key is absent,
 * the value is not a valid integer, or `getItem()` throws
 * (GAMEPLAY-STORY-012 Decisions 3 + 6).
 */
export function loadBest(storage: PersonalBestStorage): number {
  let raw: string | null;
  try {
    raw = storage.getItem(PERSONAL_BEST_KEY);
  } catch {
    return 0; // e.g. SecurityError / blocked storage; no error surfaced
  }
  if (raw === null || raw.trim() === "") return 0;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed)) return 0; // not a valid integer
  return parsed;
}
