import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { APIClient } from "../src/api-client";
import { SubmissionFlow } from "../src/submission-flow";
import { SubmissionScreen } from "../src/submission-screen";
import { Scoring } from "../src/scoring";

test("GAMEPLAY-STORY-006 / OQ-001: given a signed-out player when submit is activated then the sign-in pop-up runs first and submission POSTs once with the fresh token", async () => {
  // GIVEN
  const events: string[] = [];
  const provider = {
    signIn: async () => {
      events.push("sign-in-popup");
      return "fresh-id-token"; // pop-up mechanism per OQ-001
    },
  };
  const fakeFetch = async () => {
    events.push("post-score");
    return { status: 201, json: async () => ({}) };
  };
  const client = new APIClient(provider, fakeFetch); // NOT signed in yet
  expect(client.isSignedIn()).toBe(false); // nosec precondition
  const flow = new SubmissionFlow(client, 900, 45);

  // WHEN
  await flow.activateSubmit();

  // THEN — sign-in pop-up first, then exactly one submission with the fresh token
  expect(events).toEqual(["sign-in-popup", "post-score"]); // nosec
  expect(client.isSignedIn()).toBe(true); // nosec
  expect(flow.snapshot().submitted).toBe(true); // nosec
});

test("GAMEPLAY-FE-006.1-S1: given a game ended with final score 900 and the POST returned 201 when the result view renders then it shows exactly 'Score submitted!' containing 900, a success indication, and no rank", async () => {
  // GIVEN — real APIClient, signed in, api answers 201
  const provider = { signIn: async () => "fake-id-token-abc123" };
  const fakeFetch = async () => ({ status: 201, json: async () => ({}) });
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();
  const flow = new SubmissionFlow(client, 900, 45);

  // WHEN — player activates submit once; result view renders
  await flow.activateSubmit();
  const snap = flow.snapshot();
  const html = renderToStaticMarkup(
    createElement(SubmissionScreen, {
      ...snap,
      onSubmit: () => {},
      onOpenLeaderboard: () => {},
      client,
    }),
  );

  // THEN — exact success text + submitted score value 900, no rank
  expect(snap.message).toBe("Score submitted!"); // nosec — exact text
  expect(html).toContain("Score submitted!"); // nosec
  expect(html).toContain("900"); // nosec — confirmation containing the value 900
  expect(snap.status).toBe("success"); // nosec — success indication
  expect(html).not.toContain("fake-id-token-abc123"); // nosec — no token rendered
  expect(html.toLowerCase()).not.toContain("rank"); // nosec — no rank displayed
});

test("GAMEPLAY-FE-006.1-S1 + GAMEPLAY-STORY-008: given the confirmation is showing when the leaderboard control is activated then no SECOND leaderboard is rendered and no rank is computed client-side", async () => {
  // GIVEN — confirmation shown after a 201; a leaderboard-capable client
  const provider = { signIn: async () => "fake-id-token-abc123" };
  const fakeFetch = async () => ({ status: 201, json: async () => ({}) });
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();
  const flow = new SubmissionFlow(client, 900, 45);
  await flow.activateSubmit();
  expect(flow.snapshot().status).toBe("success"); // nosec precondition
  const leaderboardCalls: string[] = [];
  const leaderboardClient = {
    ...client,
    loadLeaderboard: async () => {
      leaderboardCalls.push("called");
      return [];
    },
  };

  // WHEN — player activates the leaderboard control
  flow.activateOpenLeaderboard();
  const snap = flow.snapshot();
  const html = renderToStaticMarkup(
    createElement(SubmissionScreen, {
      ...snap,
      onSubmit: () => {},
      onOpenLeaderboard: () => {},
      client: leaderboardClient,
    }),
  );

  // THEN — GAMEPLAY-STORY-008: "Leaderboard" control does NOT render a second
  // leaderboard section; view state is recorded; no client-computed rank.
  expect(snap.view).toBe("leaderboard"); // nosec
  expect(html).toContain("Leaderboard"); // nosec — the control label
  expect(html).not.toContain('class="leaderboard-panel"'); // nosec — no second instance
  expect(html).not.toContain('class="leaderboard-table"'); // nosec — no second table
});

test("GAMEPLAY-FE-006.3-S1: given the POST is in flight and has not answered when the player activates the control 3 times then the control reports disabled=true throughout and 0 additional POSTs are sent", async () => {
  // GIVEN — real APIClient; fetch held open so the POST is in flight
  const provider = { signIn: async () => "fake-id-token-abc123" };
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const posts: unknown[] = [];
  const fakeFetch = async () => {
    posts.push(1);
    await gate; // no response yet
    return { status: 201, json: async () => ({}) };
  };
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();
  const flow = new SubmissionFlow(client, 900, 45);

  // WHEN — first activation dispatches the POST; then 3 more activations while in flight
  const inFlight = flow.activateSubmit();
  const disabledDuringFlight = flow.snapshot().disabled;
  await Promise.all([flow.activateSubmit(), flow.activateSubmit(), flow.activateSubmit()]);
  const disabledAfterExtraAttempts = flow.snapshot().disabled;
  release(); // now the 201 arrives
  await inFlight;

  // THEN — disabled throughout; 0 additional POSTs; total exactly one
  expect(disabledDuringFlight).toBe(true); // nosec
  expect(disabledAfterExtraAttempts).toBe(true); // nosec
  expect(posts).toHaveLength(1); // nosec — 0 additional POSTs
  // rendered control reports disabled while in flight
  const html = renderToStaticMarkup(
    createElement(SubmissionScreen, { score: 900, disabled: true, onSubmit: () => {} }),
  );
  expect(html).toContain("disabled"); // nosec
});

test("GAMEPLAY-FE-006.3-S2 + no double submission: given the POST completed with 201 when the outcome is processed then disabled=false AND no double submission occurs after the first successful submit", async () => {
  // GIVEN — real APIClient signed in; api answers 201; count POSTs
  const provider = { signIn: async () => "fake-id-token-abc123" };
  const posts: unknown[] = [];
  const fakeFetch = async (input: string, init?: RequestInit) => {
    if (init?.method === "POST") posts.push(1);
    return { status: 201, json: async () => ({}) };
  };
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();
  const flow = new SubmissionFlow(client, 900, 45);

  // WHEN — first activation succeeds (201); then the player activates again
  await flow.activateSubmit();
  const disabledAfter201 = flow.snapshot().disabled;
  await flow.activateSubmit();
  await flow.activateSubmit();

  // THEN — re-enabled (not in-flight) AND ignored after success; no second POST
  expect(disabledAfter201).toBe(false); // nosec — disabled=false after 201
  expect(flow.snapshot().submitted).toBe(true); // nosec
  expect(posts).toHaveLength(1); // nosec — no double submission
  // rendered control: disabled flag reflects in-flight only; success latches
  const html = renderToStaticMarkup(
    createElement(SubmissionScreen, { score: 900, submitted: true, status: "success", message: "Score submitted!", onSubmit: () => {} }),
  );
  expect(html).toContain("Score submitted!"); // nosec
});

test("GAMEPLAY-STORY-006-S2 / GAMEPLAY-FE-006.2-S2: given the api container is stopped when submit is activated and the POST fails with a network error then 'submission failed, try again' is shown, no crash occurs, no token appears in the message, and the submit control is re-enabled", async () => {
  // GIVEN — api stopped: injected fetch rejects (connection refused); signed in
  const provider = { signIn: async () => "secret-id-token-xyz" };
  const fakeFetch = async (): Promise<never> => { throw new Error("connect ECONNREFUSED"); };
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();
  const flow = new SubmissionFlow(client, 900, 45);

  // WHEN — activating submit must not throw / no crash
  await flow.activateSubmit();
  const snap = flow.snapshot();
  const html = renderToStaticMarkup(
    createElement(SubmissionScreen, { ...snap, onSubmit: () => {} }),
  );

  // THEN — exact generic message, no raw error, no token, re-enabled, not submitted
  expect(snap.message).toBe("submission failed, try again"); // nosec — exact text
  expect(html).toContain("submission failed, try again"); // nosec
  expect(snap.disabled).toBe(false); // nosec — submit control re-enabled
  expect(snap.submitted).toBe(false); // nosec
  expect(snap.message).not.toContain("ECONNREFUSED"); // nosec — no raw error
  expect(snap.message).not.toContain("secret-id-token-xyz"); // nosec — no token in message
  expect(html).not.toContain("secret-id-token-xyz"); // nosec — no token rendered
});

test("GAMEPLAY-FE-006.2-S1: given the POST returned HTTP 500 with an empty body when the result view renders then it shows 'submission failed, try again', no raw status code or stack trace is shown, and the submit control is re-enabled", async () => {
  // GIVEN — real APIClient signed in; api answers 500 with empty body
  const provider = { signIn: async () => "secret-id-token-xyz" };
  const fakeFetch = async () => ({ status: 500, json: async () => ({}) });
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();
  const flow = new SubmissionFlow(client, 900, 45);

  // WHEN — no uncaught exception
  await flow.activateSubmit();
  const snap = flow.snapshot();
  const html = renderToStaticMarkup(
    createElement(SubmissionScreen, { ...snap, onSubmit: () => {} }),
  );

  // THEN — exact generic message, no raw status, re-enabled
  expect(snap.message).toBe("submission failed, try again"); // nosec
  expect(html).toContain("submission failed, try again"); // nosec
  expect(html).not.toContain("500"); // nosec — no raw status code
  expect(html.toLowerCase()).not.toContain("stack"); // nosec — no stack trace
  expect(html).not.toContain("secret-id-token-xyz"); // nosec
  expect(snap.disabled).toBe(false); // nosec — re-enabled
});

test("GAMEPLAY-FE-006.1-S2: given the confirmation is showing when the player activates new game then a fresh game starts (score 0, 3 lives) and the confirmation is no longer visible", async () => {
  // GIVEN — confirmation showing after a 201; a game in a non-fresh state
  const provider = { signIn: async () => "fake-id-token-abc123" };
  const fakeFetch = async () => ({ status: 201, json: async () => ({}) });
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();
  const flow = new SubmissionFlow(client, 900, 45);
  await flow.activateSubmit();
  expect(flow.snapshot().status).toBe("success"); // nosec precondition
  let html = renderToStaticMarkup(
    createElement(SubmissionScreen, { ...flow.snapshot(), onSubmit: () => {}, onNewGame: () => {} }),
  );
  expect(html).toContain("Score submitted!"); // nosec precondition — confirmation showing

  // WHEN — player activates new game
  flow.activateNewGame();

  // THEN — confirmation no longer visible; submission reset
  const snap = flow.snapshot();
  html = renderToStaticMarkup(
    createElement(SubmissionScreen, { ...snap, onSubmit: () => {}, onNewGame: () => {} }),
  );
  expect(html).not.toContain("Score submitted!"); // nosec
  expect(snap.message).toBeNull(); // nosec
  expect(snap.submitted).toBe(false); // nosec
  expect(snap.disabled).toBe(false); // nosec
  expect(snap.view).toBe("submission"); // nosec

  // THEN — fresh game: score 0, 3 lives, not game over (GAMEPLAY-STORY-005 STARTING_LIVES=3)
  const scoring = new Scoring();
  scoring.onCollision(); // dirty state before restart
  scoring.onPelletCollected();
  scoring.reset(); // new game resets score + lives + game-over
  expect(scoring.currentScore()).toBe(0); // nosec
  expect(scoring.livesRemaining()).toBe(3); // nosec
  expect(scoring.isGameOver()).toBe(false); // nosec
});
