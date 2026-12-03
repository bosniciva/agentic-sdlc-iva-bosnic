/**
 * Issue #13 — leaderboard must load from same-origin `/api/leaderboard`
 * (Caddy proxies `/api/*` to api `GET /leaderboard`, stripping `/api`).
 * NOTE: conflicts with doc scenarios LEADERBOARD-FE-002.1-S1,
 * LEADERBOARD-STORY-002-S1, LEADERBOARD-STORY-002-S2/S3 that say
 * `http://localhost:8000/leaderboard`; docs are not edited (issue #13).
 */
import { expect, test, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  // run effects synchronously (no DOM in node test env)
  return {
    ...actual,
    useEffect: (fn: () => void | (() => void)) => {
      fn();
    },
  };
});

import { API_BASE_URL, APIClient, LEADERBOARD_URL } from "../src/api-client";
import { LeaderboardScreen } from "../src/leaderboard-view";
import type { FetchCall } from "./helpers/signed-in-client";

test("#13-S2: given real production wiring (APIClient + LeaderboardScreen as App builds it) when the leaderboard loads then a GET goes to same-origin /api/leaderboard with no Authorization header and nothing calls http://localhost:8000 directly", async () => {
  // GIVEN
  const calls: FetchCall[] = [];
  // same construction + props as App.tsx; only sign-in provider + fetch are
  // injected through APIClient's production seams; same-origin API base.
  const apiClient = new APIClient(
    { signIn: async () => "fake-id-token-abc123" },
    async (input, init) => {
      calls.push({ input, init });
      return { status: 200, json: async () => [] };
    },
    API_BASE_URL,
  );

  // WHEN — App renders <LeaderboardScreen client leaderboardUrl={LEADERBOARD_URL}>
  renderToStaticMarkup(
    createElement(LeaderboardScreen, {
      client: apiClient,
      leaderboardUrl: LEADERBOARD_URL,
    }),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));

  // THEN
  expect(calls).toHaveLength(1); // nosec
  expect(calls[0].input).toBe(`${API_BASE_URL}/leaderboard`); // nosec
  expect(calls[0].input).toBe("/api/leaderboard"); // nosec — same origin, Caddy /api proxy
  expect(calls[0].input.startsWith("http://")).toBe(false); // nosec
  expect(calls[0].input.startsWith("https://")).toBe(false); // nosec
  expect(new Headers(calls[0].init?.headers).has("Authorization")).toBe(false); // nosec
  expect(JSON.stringify(calls)).not.toContain("localhost:8000"); // nosec
});
