/**
 * GAMEPLAY-STORY-008-S2 / GAMEPLAY-FE-008.2-S1
 * Leaderboard reloads after submission (201); game-over panel stays visible.
 * Real App wiring, fake fetch + fake sign-in.
 */
import { expect, test, vi } from "vitest";

import { renderApp, TWO_ENTRIES } from "./helpers/render-app";
import { serialize, findButton } from "./helpers/minidom";
import type { FetchLike } from "../src/api-client";

test("GAMEPLAY-STORY-008-S2: given a game ended and a score submitted that returned 201 when the 201 is processed then APIClient.loadLeaderboard() is called exactly once more, the table shows updated entries, and the game-over panel (final score, submit, 'Leaderboard', 'New game') is still visible", async () => {
  // GIVEN — signed-in player; game over; POST /api/scores -> 201; GET leaderboard updated to 3 entries
  let leaderboardPayload = TWO_ENTRIES;
  const calls: string[] = [];
  const fakeFetch: FetchLike = async (input, init) => {
    const url = String(input);
    calls.push(`${init?.method ?? "GET"} ${url}`);
    if (init?.method === "POST") {
      // after storing, the API returns an updated ranked list
      leaderboardPayload = [
        { rank: 1, display_name: "Alice", score: 1200, play_time_seconds: 60 },
        { rank: 2, display_name: "Bob", score: 900, play_time_seconds: 45 },
        { rank: 3, display_name: "Me", score: 500, play_time_seconds: 30 },
      ];
      return { status: 201, json: async () => ({}) };
    }
    if (url.includes("leaderboard")) return { status: 200, json: async () => leaderboardPayload };
    return { status: 200, json: async () => ({}) };
  };
  const { container, act, apiClient } = await renderApp({
    fetchImpl: fakeFetch,
    signedIn: true,
    initialGameOver: { score: 500, playTimeSeconds: 30 },
  });

  // game-over panel visible BEFORE submission
  expect(serialize(container)).toContain("Final score"); // nosec precondition

  const loadLeaderboard = vi.fn();
  const original = apiClient.loadLeaderboard.bind(apiClient);
  apiClient.loadLeaderboard = (...args: [string?]) => { loadLeaderboard(...args); return original(...args); };
  const before = loadLeaderboard.mock.calls.length;

  // WHEN — the player activates submit; the 201 response is processed
  const submit = findButton(container, "submit-score");
  expect(submit, "a submit control must be rendered").not.toBeNull(); // nosec
  await act(async () => { submit!.click(); });

  // THEN — exactly one reload since the 201 arrived
  expect(loadLeaderboard.mock.calls.length - before, JSON.stringify(calls)).toBe(1); // nosec
  // leaderboard table shows updated entries
  const html = serialize(container);
  expect(html).toContain("Me"); // nosec — new entry shown
  // game-over panel STILL visible
  expect(html).toContain("Final score"); // nosec
  expect(findButton(container, "submit-score"), "submit control still present").not.toBeNull(); // nosec
  expect(html).toContain("Leaderboard"); // nosec — Leaderboard control still present
  expect(findButton(container, "new-game-btn"), "New game still present").not.toBeNull(); // nosec
});
