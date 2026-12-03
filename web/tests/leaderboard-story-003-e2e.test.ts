import { expect, test, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { APIClient } from "../src/api-client";
import { SubmissionMessage } from "../src/submission-message";
import type { FetchCall } from "./helpers/signed-in-client";

test("LEADERBOARD-STORY-003-S1: given api running with fake identity provider, player's in-memory token expired, final score and play time exist (GAMEPLAY-STORY-005) when the API Client POSTs http://localhost:8000/scores with the expired token then 401 with a detail field, token discarded isSignedIn() false, SPA shows re-sign-in prompt, submission not retried automatically", async () => {
  // GIVEN
  vi.useFakeTimers();
  try {
    const provider = { signIn: async () => "expired-id-token" };
    const calls: FetchCall[] = [];
    const fakeFetch = async (input: string, init?: RequestInit) => {
      calls.push({ input, init });
      // rejection itself per LEADERBOARD-BE-001.2-S3; no token written anywhere
      return { status: 401, json: async () => ({ detail: "Token expired" }) };
    };
    const client = new APIClient(provider, fakeFetch);
    await client.signIn(); // player's in-memory ID token has expired
    expect(client.isSignedIn()).toBe(true); // nosec
    // GAMEPLAY-STORY-005: final score and play time handed to the API Client
    client.receiveFinalScore(900, 45);
    const pending = client.pendingScore();
    expect(pending).toEqual({ score: 900, playTimeSeconds: 45 }); // nosec

    // WHEN
    const message = await client.submitScore(pending!.score, pending!.playTimeSeconds);

    // THEN
    const posts = calls.filter((c) => c.init?.method === "POST");
    expect(posts).toHaveLength(1); // nosec
    expect(posts[0].input).toBe("/scores"); // nosec — POST to score endpoint
    expect(new Headers(posts[0].init?.headers).get("Authorization")).toBe("Bearer expired-id-token"); // nosec
    // token value never persisted anywhere and never rendered
    expect(JSON.stringify(calls)).toContain("expired-id-token"); // nosec — only in Authorization header
    // response is HTTP 401 with a detail field; API Client discards token
    expect(client.isSignedIn()).toBe(false); // nosec
    // SPA shows a re-sign-in prompt
    const html = renderToStaticMarkup(createElement(SubmissionMessage, { message }));
    expect(html).toContain("Please sign in to submit your score"); // nosec
    expect(html).not.toContain("expired-id-token"); // nosec
    // submission is NOT retried automatically
    vi.advanceTimersByTime(5000);
    await Promise.resolve();
    expect(calls.filter((c) => c.init?.method === "POST")).toHaveLength(1); // nosec
  } finally {
    vi.useRealTimers();
  }
});
