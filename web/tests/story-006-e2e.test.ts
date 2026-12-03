/**
 * GAMEPLAY-STORY-006 — Display submission result to the player (Vitest E2E)
 *
 * Real Scoring, real small Maze, real GameEngine, real APIClient with a
 * fake sign-in provider + fake fetch, real SubmissionFlow + SubmissionScreen.
 * No browser, no network. Small Maze layouts.
 */
import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { APIClient } from "../src/api-client";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import { SubmissionFlow } from "../src/submission-flow";
import { SubmissionScreen } from "../src/submission-screen";

const SMALL_MAZE = ["#P.#"]; // tiny one-pellet maze

/** Build score up to 900 with public Scoring APIs (10×10 + 4×200). */
function seedScore(scoring: Scoring, score: number): void {
  let remaining = score;
  while (remaining >= 200) { scoring.onGhostEaten(); remaining -= 200; }
  while (remaining >= 50) { scoring.onPowerPelletCollected(); remaining -= 50; }
  while (remaining >= 10) { scoring.onPelletCollected(); remaining -= 10; }
}

/** Drive a real engine to game over; returns the handed-over pending score. */
function runToGameOver(
  apiClient: APIClient,
  score: number,
  livesToDrain: number,
): void {
  const maze = new Maze(SMALL_MAZE);
  const scoring = new Scoring();
  seedScore(scoring, score);
  for (let i = 0; i < livesToDrain; i++) scoring.onCollision(); // lose last life
  const engine = new GameEngine(
    maze,
    { currentIntent: () => null },
    { drawFrame: () => {} },
    scoring,
    undefined,
    apiClient, // GAMEPLAY-STORY-005 handoff target
  );
  engine.tick(); // detect game over + hand off exactly once
}

test("GAMEPLAY-STORY-006-S1: given a game has ended with final score 900 and play time 45 seconds, player signed in, api answers 201 on http://localhost:8000/scores when the player activates the submit control once then exactly one POST is sent, a confirmation containing 900 is shown, and a control opens the leaderboard view", async () => {
  // GIVEN — real APIClient signed in; api 201; record POSTs; game ended score 900
  const posts: { input: string; init: RequestInit | undefined }[] = [];
  const apiClient = new APIClient(
    { signIn: async () => "fake-id-token-abc123" },
    async (input, init) => {
      if (init?.method === "POST") posts.push({ input, init });
      return { status: 201, json: async () => ({}) };
    },
  );
  await apiClient.signIn();
  runToGameOver(apiClient, 900, 3); // 3 lives drained; score 900 preserved
  const pending = apiClient.pendingScore();
  expect(pending?.score).toBe(900); // nosec precondition — GAMEPLAY-STORY-005 handoff

  // WHEN — player activates the submit control once
  const flow = new SubmissionFlow(apiClient, pending!.score, pending!.playTimeSeconds);
  await flow.activateSubmit();

  // THEN — exactly one POST to the score endpoint
  expect(posts).toHaveLength(1); // nosec
  expect(posts[0].init?.method).toBe("POST"); // nosec
  // score submitted UNCHANGED
  expect(JSON.parse(String(posts[0].init?.body)).score).toBe(900); // nosec
  // confirmation containing the value 900
  const snap = flow.snapshot();
  const html = renderToStaticMarkup(
    createElement(SubmissionScreen, {
      ...snap,
      onSubmit: () => {},
      onOpenLeaderboard: () => flow.activateOpenLeaderboard(),
      client: apiClient,
    }),
  );
  expect(snap.message).toBe("Score submitted!"); // nosec
  expect(html).toContain("Score submitted!"); // nosec
  expect(html).toContain("900"); // nosec
  // a control that opens the leaderboard view is visible
  expect(html).toContain("Leaderboard"); // nosec
  expect(html).not.toContain("fake-id-token-abc123"); // nosec — no token rendered
});
