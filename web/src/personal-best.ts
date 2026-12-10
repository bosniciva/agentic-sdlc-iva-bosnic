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
  try {
    const raw = storage.getItem(PERSONAL_BEST_KEY);
    if (raw === null || typeof raw !== "string" || raw.trim() === "") return 0;
    const parsed = Number(raw);
    if (!Number.isInteger(parsed)) return 0; // not a valid integer
    return parsed;
  } catch {
    return 0; // e.g. SecurityError / blocked storage; no error surfaced
  }
}

/**
 * Writes `score` under `PERSONAL_BEST_KEY`. Returns `true` when the write
 * succeeded, `false` when `setItem()` threw (e.g. quota exceeded /
 * blocked storage); errors never propagate and `bestScore` is left
 * unchanged by callers when this returns `false`
 * (GAMEPLAY-STORY-012 Decisions 4 + 6). Callers invoke this only when
 * `finalScore > bestScore`.
 */
export function saveBest(storage: PersonalBestStorage, score: number): boolean {
  try {
    storage.setItem(PERSONAL_BEST_KEY, String(score));
    return true;
  } catch {
    return false; // no error surfaced; in-memory best left unchanged
  }
}

/**
 * Game-over handler (GAMEPLAY-STORY-012 Decisions 4 + 6): when
 * `finalScore > bestScore`, persist `finalScore` and return it as the new
 * `bestScore`; an equal or lower score leaves storage and `bestScore`
 * unchanged. A failed `setItem()` leaves `bestScore` unchanged. Never
 * throws; the game-over panel and score-submit flow are unaffected.
 */
export function handleGameOver(
  storage: PersonalBestStorage,
  bestScore: number,
  finalScore: number,
): number {
  if (finalScore > bestScore) {
    if (saveBest(storage, finalScore)) return finalScore;
  }
  return bestScore;
}
