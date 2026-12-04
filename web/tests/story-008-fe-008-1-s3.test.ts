/**
 * GAMEPLAY-FE-008.1-S3 — fetch failure shows "Could not load leaderboard".
 */
import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { APIClient } from "../src/api-client";
import { LeaderboardView, loadLeaderboardViewState, LEADERBOARD_UNAVAILABLE_MESSAGE } from "../src/leaderboard-view";

test("GAMEPLAY-FE-008.1-S3: given APIClient.loadLeaderboard() rejects with a network error when the leaderboard section renders then the <tbody> contains exactly one <tr> with a cell 'Could not load leaderboard' and no uncaught exception propagates", async () => {
  // GIVEN a real APIClient whose fetch rejects; production loadLeaderboard -> error state
  const client = new APIClient({ signIn: async () => "x" }, async () => { throw new Error("Failed to fetch"); });
  expect(LEADERBOARD_UNAVAILABLE_MESSAGE).toBe("Could not load leaderboard"); // nosec

  // WHEN — no throw
  const state = await loadLeaderboardViewState(client);
  const html = renderToStaticMarkup(createElement(LeaderboardView, { state }));

  // THEN
  expect(state.status).toBe("error"); // nosec
  const tbody = html.split("<tbody>")[1]?.split("</tbody>")[0] ?? "";
  expect(tbody.split("<tr").slice(1)).toHaveLength(1); // nosec
  expect(tbody).toContain("Could not load leaderboard"); // nosec
  // still exactly one leaderboard panel + table, thead rendered
  expect(html.match(/class="leaderboard-panel"/g)?.length ?? 0).toBe(1); // nosec
  expect(html).toContain("<thead>"); // nosec
});
