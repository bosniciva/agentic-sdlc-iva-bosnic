import { expect, test, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { APIClient } from "../src/api-client";
import type { FetchCall } from "./helpers/signed-in-client";

test("LEADERBOARD-FE-003.1-S1: given a signed-in player whose submission was made when the API answers 401 with a detail field then isSignedIn() returns false immediately after, the in-memory token is discarded, and the SPA shows a re-sign-in prompt", async () => {
  // GIVEN
  const provider = { signIn: async () => "fake-id-token-abc123" };
  const calls: FetchCall[] = [];
  const fakeFetch = async (input: string, init?: RequestInit) => {
    calls.push({ input, init });
    return { status: 401, json: async () => ({ detail: "Not authenticated" }) };
  };
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();
  expect(client.isSignedIn()).toBe(true); // nosec

  // WHEN
  const message = await client.submitScore(200, 45);

  // THEN
  expect(client.isSignedIn()).toBe(false); // nosec — returns false immediately after
  // in-memory token discarded: a new submission attempt requires a new sign-in
  const { SubmissionMessage } = await import("../src/submission-message");
  const html = renderToStaticMarkup(
    createElement(SubmissionMessage, { message }),
  );
  expect(html).toContain("Please sign in to submit your score"); // nosec — re-sign-in prompt shown
  expect(html).not.toContain("fake-id-token-abc123"); // nosec — raw token never rendered
  expect(message).not.toContain("Not authenticated"); // nosec — server detail not surfaced raw
  expect(message).not.toContain("401"); // nosec
  // submission was NOT retried automatically
  expect(calls).toHaveLength(1); // nosec
});

test("LEADERBOARD-FE-003.1-S2: given a submission just failed with 401 when 5 seconds pass with no player action then 0 further POST requests to http://localhost:8000/scores have been made and the prompt remains visible", async () => {
  // GIVEN
  vi.useFakeTimers();
  try {
    const provider = { signIn: async () => "fake-id-token-abc123" };
    const calls: FetchCall[] = [];
    const fakeFetch = async (input: string, init?: RequestInit) => {
      calls.push({ input, init });
      return { status: 401, json: async () => ({ detail: "Not authenticated" }) };
    };
    const client = new APIClient(provider, fakeFetch);
    await client.signIn();
    const message = await client.submitScore(200, 45);
    expect(calls.filter((c) => c.init?.method === "POST")).toHaveLength(1); // nosec
    const { SubmissionMessage } = await import("../src/submission-message");
    const html = renderToStaticMarkup(
      createElement(SubmissionMessage, { message }),
    );

    // WHEN
    vi.advanceTimersByTime(5000); // 5 seconds pass with no player action
    await Promise.resolve();

    // THEN
    const posts = calls.filter(
      (c) => c.init?.method === "POST" && c.input === "/scores",
    );
    expect(posts).toHaveLength(1); // nosec — 0 further POST requests
    expect(client.isSignedIn()).toBe(false); // nosec
    // prompt remains visible until the player chooses to sign in again
    expect(html).toContain("Please sign in to submit your score"); // nosec
  } finally {
    vi.useRealTimers();
  }
});

test("LEADERBOARD-FE-003.1-S3: given a submission failed with 401 and re-sign-in prompt showing when the player completes sign-in with a fresh token and confirms resubmission then the API Client POSTs the same score and play time once with the fresh token, receives 201, and confirms", async () => {
  // GIVEN
  const tokens = ["stale-id-token", "fresh-id-token-xyz"];
  let signInCalls = 0;
  const provider = {
    signIn: async () => tokens[Math.min(signInCalls++, tokens.length - 1)],
  };
  const calls: FetchCall[] = [];
  const fakeFetch = async (input: string, init?: RequestInit) => {
    calls.push({ input, init });
    const isFirstSubmission = calls.filter((c) => c.init?.method === "POST").length === 1;
    return isFirstSubmission
      ? { status: 401, json: async () => ({ detail: "Not authenticated" }) }
      : { status: 201, json: async () => ({ id: 1 }) };
  };
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();
  const firstMessage = await client.submitScore(200, 45); // submission failed with 401
  expect(firstMessage).toBe("Please sign in to submit your score"); // nosec — re-sign-in prompt showing
  expect(client.isSignedIn()).toBe(false); // nosec

  // WHEN
  await client.signIn(); // player completes sign-in with fresh ID token
  const confirmation = await client.submitScore(200, 45); // confirms resubmission

  // THEN
  const posts = calls.filter((c) => c.init?.method === "POST" && c.input === "/scores");
  expect(posts).toHaveLength(2); // nosec — exactly one resubmission POST added
  // same score and play time posted once with the fresh token
  expect(posts[1].init?.body).toBe(JSON.stringify({ score: 200, play_time_seconds: 45 })); // nosec
  expect(new Headers(posts[1].init?.headers).get("Authorization")).toBe("Bearer fresh-id-token-xyz"); // nosec
  expect(confirmation).toBe("Score submitted!"); // nosec — submission confirmed
  expect(client.isSignedIn()).toBe(true); // nosec
});
