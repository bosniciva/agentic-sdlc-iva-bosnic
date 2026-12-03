import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { LeaderboardView } from "../src/leaderboard-view";

// 3-entry payload from LEADERBOARD-BE-002.1-S1
const THREE_ENTRIES = [
  { rank: 1, display_name: "Alice", score: 1200, play_time_seconds: 40 },
  { rank: 2, display_name: "Bob", score: 900, play_time_seconds: 50 },
  { rank: 3, display_name: "Carol", score: 500, play_time_seconds: 30 },
];

test("LEADERBOARD-FE-002.2-S1: given APIClient.loadLeaderboard() returned the 3-entry payload when the leaderboard view renders then 3 rows are shown, one per entry, first row rank 1 + display name + score 1200 + play time", () => {
  // GIVEN
  const state = { status: "ready", entries: THREE_ENTRIES } as const;

  // WHEN
  const html = renderToStaticMarkup(
    createElement(LeaderboardView, { state }),
  );

  // THEN
  // 3 rows, one per entry
  const rowCount = html.split('class="leaderboard-row"').length - 1;
  expect(rowCount).toBe(3); // nosec
  // first row shows rank 1, display name, score 1200, play time
  const firstRow = html.split('class="leaderboard-row"')[1];
  expect(firstRow).toContain("1"); // nosec
  expect(firstRow).toContain("Alice"); // nosec — display name of the 1200-score player
  expect(firstRow).toContain("1200"); // nosec
  expect(firstRow).toContain("40"); // nosec — play time
  // remaining entries rendered in order
  expect(html).toContain("Bob"); // nosec
  expect(html).toContain("900"); // nosec
  expect(html).toContain("Carol"); // nosec
  expect(html).toContain("500"); // nosec
});

test("LEADERBOARD-FE-002.2-S2: given APIClient.loadLeaderboard() rejects with a network error when the leaderboard view renders then an error message mentioning the leaderboard is shown, no uncaught exception occurs, and no token or sign-in prompt appears", async () => {
  // GIVEN
  const { APIClient } = await import("../src/api-client");
  const { loadLeaderboardViewState } = await import("../src/leaderboard-view");
  let signInCalls = 0;
  const provider = {
    signIn: async () => {
      signInCalls += 1;
      return "fake-id-token";
    },
  };
  const client = new APIClient(provider, async () => {
    throw new Error("Failed to fetch"); // network error: API container stopped
  });

  // WHEN
  const state = await loadLeaderboardViewState(client); // must not throw
  const html = renderToStaticMarkup(createElement(LeaderboardView, { state }));

  // THEN
  expect(state.status).toBe("error"); // nosec
  expect(html.toLowerCase()).toContain("leaderboard"); // nosec — error mentions the leaderboard
  expect(html).not.toContain("fake-id-token"); // nosec — no token rendered
  expect(signInCalls).toBe(0); // nosec — no sign-in prompt / no sign-in flow
  expect(html.toLowerCase()).not.toContain("sign in"); // nosec
  expect(html).not.toContain("\nstack"); // nosec
});
