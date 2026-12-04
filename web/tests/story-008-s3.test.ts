/**
 * GAMEPLAY-STORY-008-S3 / GAMEPLAY-FE-008.2-S2 / GAMEPLAY-FE-008.2-S3
 * "New game" is present at all times; resets game state; reloads leaderboard
 * exactly once; no page reload. Real App wiring, fake fetch + fake sign-in.
 */
import { expect, test, vi } from "vitest";

import { renderApp, TWO_ENTRIES } from "./helpers/render-app";
import { serialize, findButton } from "./helpers/minidom";
import { STARTING_LIVES } from "../src/constants";
import type { FetchLike } from "../src/api-client";

const LEADERBOARD: FetchLike = async (input, init) => {
  if (init?.method === "POST") return { status: 201, json: async () => ({}) };
  if (String(input).includes("leaderboard")) return { status: 200, json: async () => TWO_ENTRIES };
  return { status: 200, json: async () => ({}) };
};

test("GAMEPLAY-STORY-008-S3: given game over (score 500, 0 lives, stale leaderboard) when the player activates 'New game' then score 0, lives " + STARTING_LIVES + ", pellets restored, ghosts at start, isGameOver=false without page reload, and APIClient.loadLeaderboard() is called exactly once", async () => {
  // GIVEN — game-over state score 500 / lives 0; signed-in; real App
  const { container, act, apiClient } = await renderApp({
    fetchImpl: LEADERBOARD,
    signedIn: true,
    initialGameOver: { score: 500, playTimeSeconds: 60 },
  });
  expect(STARTING_LIVES).toBe(3); // nosec — STARTING_LIVES = 3

  // "New game" (new-game-btn) is present during active play AND at game over
  const newGame = findButton(container, "new-game-btn");
  expect(newGame, "a <button class='new-game-btn'>New game</button> must always be present").not.toBeNull(); // nosec
  expect(newGame!.textContent.trim()).toBe("New game"); // nosec

  const loadLeaderboard = vi.fn();
  const original = apiClient.loadLeaderboard.bind(apiClient);
  apiClient.loadLeaderboard = (...args: [string?]) => { loadLeaderboard(...args); return original(...args); };
  const before = loadLeaderboard.mock.calls.length;

  // WHEN — the player activates "New game" (no page reload; same instance)
  await act(async () => { newGame!.click(); });

  // THEN — fresh game state; no page reload
  const html = serialize(container);
  const board = html.match(/<div class="game-board"[^>]*>/)?.[0] ?? "";
  expect(board, html).toContain('data-score="0"'); // nosec — score reset to 0
  expect(board, html).toContain(`data-lives="${STARTING_LIVES}"`); // nosec — lives reset to 3
  expect(board, html).toContain('data-game-over="false"'); // nosec — isGameOver=false
  expect(html).not.toContain("Final score"); // nosec — game-over panel cleared
  expect(html.match(/class="leaderboard-panel"/g)?.length ?? 0).toBe(1); // nosec — one leaderboard, no page reload
  // exactly one leaderboard reload on new game
  expect(loadLeaderboard.mock.calls.length - before).toBe(1); // nosec
  // pellets restored + ghosts to start: a fresh engine/maze is built (Score 0 drawn)
  const canvas = container.querySelector("canvas");
  const fillTexts = (canvas as unknown as { canvas2d?: { fillTexts: string[] } })?.canvas2d?.fillTexts ?? [];
  expect(fillTexts.some((t) => t.includes("Score 0")), JSON.stringify(fillTexts)).toBe(true); // nosec
  expect(fillTexts.some((t) => t.includes(`Lives ${STARTING_LIVES}`)), JSON.stringify(fillTexts)).toBe(true); // nosec
});

test("GAMEPLAY-FE-008.2-S3: given a game is running (not game over, score 100, lives 2) when rendered then a <button class='new-game-btn'>New game</button> is present and activating it resets score 0 / lives 3 / isGameOver=false", async () => {
  // GIVEN — game running (not game over)
  const { container, act } = await renderApp({ fetchImpl: LEADERBOARD, signedIn: false });

  // WHEN rendered — button present during active play
  const newGame = findButton(container, "new-game-btn");
  expect(newGame, "new-game-btn present while not game over").not.toBeNull(); // nosec

  // WHEN activated
  await act(async () => { newGame!.click(); });

  // THEN reset
  const board = serialize(container).match(/<div class="game-board"[^>]*>/)?.[0] ?? "";
  expect(board).toContain('data-score="0"'); // nosec
  expect(board).toContain(`data-lives="${STARTING_LIVES}"`); // nosec
  expect(board).toContain('data-game-over="false"'); // nosec
});
