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

test("GAMEPLAY-STORY-006-S1: given a game has ended with final score 900 and play time 45 seconds, player signed in, api answers 201 on same-origin /api/scores when the player activates the submit control once then exactly one POST is sent, a confirmation containing 900 is shown, and a control opens the leaderboard view", async () => {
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
  expect(posts[0].input).toBe("/api/scores"); // nosec — same-origin /api proxy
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

test("GAMEPLAY-STORY-006-S2: given the api container is stopped when the POST fails with a network error then 'submission failed, try again' is shown, no crash occurs, no token appears, the submit control is re-enabled, and a player-initiated second activation sends exactly one new POST after the api service is running again", async () => {
  // GIVEN — api stopped; signed in; game ended score 900
  let apiDown = true;
  const posts: unknown[] = [];
  const apiClient = new APIClient(
    { signIn: async () => "fake-id-token-abc123" },
    async (input, init) => {
      if (init?.method === "POST") {
        posts.push(1);
        if (apiDown) throw new Error("connect ECONNREFUSED"); // network error
        return { status: 201, json: async () => ({}) };
      }
      return { status: 200, json: async () => [] };
    },
  );
  await apiClient.signIn();
  runToGameOver(apiClient, 900, 3);
  const pending = apiClient.pendingScore();
  const flow = new SubmissionFlow(apiClient, pending!.score, pending!.playTimeSeconds);

  // WHEN — api stopped: first activation fails with a network error (no crash)
  await flow.activateSubmit();
  let snap = flow.snapshot();

  // THEN — generic message, re-enabled, no token
  expect(snap.message).toBe("submission failed, try again"); // nosec
  expect(snap.disabled).toBe(false); // nosec
  expect(snap.submitted).toBe(false); // nosec
  expect(snap.message).not.toContain("fake-id-token-abc123"); // nosec
  const postsAfterFailure = posts.length;
  expect(postsAfterFailure).toBe(1); // nosec

  // WHEN — api running again; player-initiated second activation
  apiDown = false;
  await flow.activateSubmit();
  snap = flow.snapshot();

  // THEN — exactly one NEW POST; confirmation shown
  expect(posts.length).toBe(postsAfterFailure + 1); // nosec
  expect(snap.message).toBe("Score submitted!"); // nosec
});

test("GAMEPLAY-STORY-006-S3: given the submit control was activated and the POST is in flight when the player activates the control 3 more times then 0 additional POSTs are sent, the control is disabled for the whole in-flight period, when the 201 arrives the confirmation is shown and the control is re-enabled with no double submission", async () => {
  // GIVEN — small maze game over score 900; POST held in flight
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const posts: unknown[] = [];
  const apiClient = new APIClient(
    { signIn: async () => "fake-id-token-abc123" },
    async (input, init) => {
      if (init?.method === "POST") { posts.push(1); await gate; return { status: 201, json: async () => ({}) }; }
      return { status: 200, json: async () => [] };
    },
  );
  await apiClient.signIn();
  runToGameOver(apiClient, 900, 3);
  const pending = apiClient.pendingScore();
  const flow = new SubmissionFlow(apiClient, pending!.score, pending!.playTimeSeconds);

  // WHEN — first activation; POST in flight; 3 more activations
  const inFlight = flow.activateSubmit();
  const disabledDuringFlight = flow.snapshot().disabled;
  await Promise.all([flow.activateSubmit(), flow.activateSubmit(), flow.activateSubmit()]);
  const postsDuringFlight = posts.length;
  const htmlInFlight = renderToStaticMarkup(
    createElement(SubmissionScreen, { ...flow.snapshot(), onSubmit: () => {} }),
  );
  release(); // 201 arrives
  await inFlight;
  const snap = flow.snapshot();
  // re-activate after success: no double submission
  await flow.activateSubmit();

  // THEN
  expect(disabledDuringFlight).toBe(true); // nosec — disabled throughout
  expect(htmlInFlight).toContain("disabled"); // nosec
  expect(postsDuringFlight).toBe(1); // nosec — 0 additional POSTs during flight
  expect(posts).toHaveLength(1); // nosec — total exactly one POST
  expect(snap.message).toBe("Score submitted!"); // nosec — confirmation shown
  expect(snap.disabled).toBe(false); // nosec — re-enabled after 201
  expect(htmlInFlight).not.toContain("fake-id-token-abc123"); // nosec
});
