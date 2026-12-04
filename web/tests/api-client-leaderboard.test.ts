import { expect, test } from "vitest";

import { APIClient } from "../src/api-client";
import type { FetchCall } from "./helpers/signed-in-client";

// 3-entry payload from LEADERBOARD-BE-002.1-S1
const THREE_ENTRIES = [
  { rank: 1, display_name: "Alice", score: 1200, play_time_seconds: 40 },
  { rank: 2, display_name: "Bob", score: 900, play_time_seconds: 50 },
  { rank: 3, display_name: "Carol", score: 500, play_time_seconds: 30 },
];

test("LEADERBOARD-FE-002.1-S1: given a not-signed-in player when APIClient.loadLeaderboard() is called then a GET request to same-origin /api/leaderboard is sent with no Authorization header, no sign-in flow is triggered, and the 3-entry payload is returned", async () => {
  // GIVEN
  let signInCalls = 0;
  const provider = {
    signIn: async () => {
      signInCalls += 1;
      return "fake-id-token";
    },
  };
  const calls: FetchCall[] = [];
  const fakeFetch = async (input: string, init?: RequestInit) => {
    calls.push({ input, init });
    return { status: 200, json: async () => THREE_ENTRIES };
  };
  const client = new APIClient(provider, fakeFetch);
  expect(client.isSignedIn()).toBe(false); // nosec

  // WHEN
  const entries = await client.loadLeaderboard();

  // THEN
  expect(calls).toHaveLength(1); // nosec
  expect(calls[0].input).toBe("/api/leaderboard"); // nosec — same-origin, Caddy /api proxy
  expect(calls[0].init?.method ?? "GET").toBe("GET"); // nosec
  const headers = new Headers(calls[0].init?.headers);
  expect(headers.has("Authorization")).toBe(false); // nosec
  expect(signInCalls).toBe(0); // nosec — no sign-in flow is triggered
  expect(client.isSignedIn()).toBe(false); // nosec
  expect(entries).toHaveLength(3); // nosec
  expect(entries).toEqual(THREE_ENTRIES); // nosec
});
