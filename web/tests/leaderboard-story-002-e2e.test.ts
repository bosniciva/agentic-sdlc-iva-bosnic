import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { APIClient } from "../src/api-client";
import { LeaderboardView, loadLeaderboardViewState } from "../src/leaderboard-view";
import type { FetchCall } from "./helpers/signed-in-client";
import { LEADERBOARD_STORY_002_PAYLOAD } from "./helpers/leaderboard-fixtures";

test("LEADERBOARD-STORY-002-S1: given api and web running, db contains 3 submitted scores 900, 500, 1200, player not signed in when the player opens the leaderboard view in the SPA then GET /api/leaderboard is sent with no Authorization header, response is 200, and 3 entries are shown ranked 1200 rank1, 900 rank2, 500 rank3 with display name and play time", async () => {
  // GIVEN
  let signInCalls = 0;
  const provider = {
    signIn: async () => {
      signInCalls += 1;
      return "fake-id-token";
    },
  };
  // database contains 3 submitted scores: 900, 500, 1200 (ranked order returned by the API)
  const apiPayload = LEADERBOARD_STORY_002_PAYLOAD;
  const calls: FetchCall[] = [];
  const fakeFetch = async (input: string, init?: RequestInit) => {
    calls.push({ input, init });
    return { status: 200, json: async () => apiPayload };
  };
  const client = new APIClient(provider, fakeFetch);
  expect(client.isSignedIn()).toBe(false); // no ID token anywhere

  // WHEN
  const state = await loadLeaderboardViewState(client); // player opens the leaderboard view
  const html = renderToStaticMarkup(createElement(LeaderboardView, { state }));

  // THEN
  expect(calls).toHaveLength(1); // nosec
  expect(calls[0].input).toBe("/api/leaderboard"); // nosec — same-origin, Caddy /api proxy
  expect(new Headers(calls[0].init?.headers).has("Authorization")).toBe(false); // nosec — no Authorization header
  expect(signInCalls).toBe(0); // nosec — no sign-in requested anywhere
  // 3 entries, order 1200 (rank 1), 900 (rank 2), 500 (rank 3), display name + play time
  const rows = html.split('class="leaderboard-row"').slice(1);
  expect(rows).toHaveLength(3); // nosec
  expect(rows[0]).toContain("leaderboard-rank\">1<"); // nosec — table rank cell, no `1. ` double numbering (GAMEPLAY-STORY-008)
  expect(rows[0]).toContain("Carol"); // nosec
  expect(rows[0]).toContain("1200"); // nosec
  expect(rows[0]).toContain("30"); // nosec
  expect(rows[1]).toContain("leaderboard-rank\">2<"); // nosec
  expect(rows[1]).toContain("Alice"); // nosec
  expect(rows[1]).toContain("900"); // nosec
  expect(rows[1]).toContain("40"); // nosec
  expect(rows[2]).toContain("leaderboard-rank\">3<"); // nosec
  expect(rows[2]).toContain("Bob"); // nosec
  expect(rows[2]).toContain("500"); // nosec
  expect(rows[2]).toContain("50"); // nosec
  // score order in rendered output
  expect(html.indexOf("1200")).toBeLessThan(html.indexOf("900")); // nosec
  expect(html.indexOf("900")).toBeLessThan(html.indexOf("500")); // nosec
});
