/**
 * Issue #13 — browser score submission must go through Caddy's same-origin
 * `/api` proxy. The SPA is served by Caddy (web/Caddyfile), which proxies
 * ONLY `/api/*` to the api service (stripping `/api`). A POST to bare
 * `/scores` hits the SPA fallback, never the API; a call to
 * `http://localhost:8000` bypasses Caddy and is blocked by the browser
 * (no CORS on the API). NOTE: conflicts with doc scenarios
 * LEADERBOARD-FE-001.2-S1/LS-003-S1/LS-004-S1-S2/GAMEPLAY-STORY-006-S1
 * that say `http://localhost:8000/scores` or bare `/scores`; docs are not
 * edited (issue #13) — see the conflict list in the run report.
 */
import { expect, test, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const captured = vi.hoisted(() => ({ onSubmit: null as null | (() => void) }));

vi.mock("../src/submission-screen", () => ({
  SubmissionScreen: (props: { onSubmit: () => void }) => {
    captured.onSubmit = props.onSubmit;
    return null;
  },
}));

import { API_BASE_URL, APIClient, LEADERBOARD_URL } from "../src/api-client";
import { SubmissionPanel } from "../src/submission-panel";
import type { FetchCall } from "./helpers/signed-in-client";

test("#13-S1: given real production wiring (APIClient + SubmissionPanel as App builds it, signed in) when the player submits a score then exactly one POST goes to same-origin /api/scores and nothing calls http://localhost:8000 directly", async () => {
  // GIVEN
  const calls: FetchCall[] = [];
  // same construction + props as App.tsx; only sign-in provider + fetch are
  // injected through APIClient's production seams; same-origin API base.
  const apiClient = new APIClient(
    { signIn: async () => "fake-id-token-abc123" },
    async (input, init) => {
      calls.push({ input, init });
      return { status: 201, json: async () => ({}) };
    },
    API_BASE_URL,
  );
  await apiClient.signIn(); // player signed in (App: real Google sign-in)
  renderToStaticMarkup(
    createElement(SubmissionPanel, {
      client: apiClient,
      score: 900,
      playTimeSeconds: 45,
      onNewGame: () => {},
      leaderboardUrl: LEADERBOARD_URL,
    }),
  );

  // WHEN
  captured.onSubmit?.(); // player activates the submit control once
  await new Promise((resolve) => setTimeout(resolve, 0));

  // THEN
  const posts = calls.filter((c) => c.init?.method === "POST");
  expect(posts).toHaveLength(1); // nosec
  expect(posts[0].input).toBe(`${API_BASE_URL}/scores`); // nosec
  expect(posts[0].input).toBe("/api/scores"); // nosec — same origin, Caddy /api proxy
  expect(posts[0].input.startsWith("http://")).toBe(false); // nosec
  expect(posts[0].input.startsWith("https://")).toBe(false); // nosec
  expect(JSON.stringify(calls)).not.toContain("localhost:8000"); // nosec
});
