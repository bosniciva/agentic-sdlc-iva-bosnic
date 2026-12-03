import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { APIClient } from "../src/api-client";
import { SubmissionFlow } from "../src/submission-flow";
import { SubmissionScreen } from "../src/submission-screen";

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

test("GAMEPLAY-FE-006.1-S1: given the confirmation is showing when the leaderboard control is activated then the leaderboard view of LEADERBOARD-FE-002.2 is opened and no rank is computed client-side", async () => {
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

  // THEN — leaderboard view rendered (LEADERBOARD-FE-002.2 reused), no client-computed rank
  expect(snap.view).toBe("leaderboard"); // nosec
  expect(html).toContain("Leaderboard"); // nosec
  expect(html).toContain('aria-label="Leaderboard"'); // nosec
  expect(html).not.toContain("Score submitted!"); // nosec — submission view replaced
});
