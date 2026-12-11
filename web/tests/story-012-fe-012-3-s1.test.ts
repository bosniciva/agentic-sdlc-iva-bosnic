import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { APIClient } from "../src/api-client";
import { App, type AppProps } from "../src/App";
import { handleGameOver, type PersonalBestStorage } from "../src/personal-best";

/** Fake storage whose `setItem` always throws DOMException QuotaExceededError. */
function throwingSetItemStorage(): PersonalBestStorage {
  return {
    getItem(_key: string): string | null {
      return "500"; // reads work; in-memory bestScore = 500
    },
    setItem(_key: string, _value: string): void {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    },
  };
}

test("GAMEPLAY-FE-012.3-S1: given storage whose setItem always throws DOMException QuotaExceededError, a game ends with finalScore 2000, bestScore = 500 when the game-over handler runs then no exception propagates, bestScore remains 500 (in-memory value not updated when storage write fails), and the game-over panel is still rendered with isGameOver = true", () => {
  // GIVEN
  const storage = throwingSetItemStorage();
  let bestScore = 500;
  const finalScore = 2000;
  let noExceptionPropagated = true;

  // WHEN
  try {
    bestScore = handleGameOver(storage, bestScore, finalScore);
  } catch {
    noExceptionPropagated = false;
  }

  // THEN
  expect(noExceptionPropagated).toBe(true); // nosec — no exception propagates
  expect(bestScore).toBe(500); // nosec — in-memory value not updated on write failure

  // …and the game-over panel is still rendered with isGameOver = true
  const apiClient = new APIClient({ signIn: async () => "" });
  const html = renderToStaticMarkup(
    createElement<AppProps>(App, {
      apiClient,
      storage,
      initialGameOver: { score: finalScore, playTimeSeconds: 60 }, // game over
    }),
  );
  expect(html).toContain('data-game-over="true"'); // nosec
  expect(html).toContain('class="submission"'); // nosec — game-over panel rendered
  expect(html).toContain(`Final score: ${finalScore}`); // nosec
  expect(html).toContain('<span class="best-score">Best: 500</span>'); // nosec
});
