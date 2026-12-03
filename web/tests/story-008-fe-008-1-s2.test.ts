/**
 * GAMEPLAY-FE-008.1-S2 — empty leaderboard shows "No scores yet".
 */
import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { LeaderboardView, LEADERBOARD_EMPTY_MESSAGE } from "../src/leaderboard-view";

test("GAMEPLAY-FE-008.1-S2: given APIClient.loadLeaderboard() resolves with [] when the leaderboard section renders then the <tbody> contains exactly one <tr> with a cell 'No scores yet' and the <thead> still renders all four column headers", () => {
  // GIVEN empty list
  const state = { status: "ready", entries: [] } as const;

  // WHEN
  const html = renderToStaticMarkup(createElement(LeaderboardView, { state }));

  // THEN
  expect(LEADERBOARD_EMPTY_MESSAGE).toBe("No scores yet"); // nosec
  const tbody = html.split("<tbody>")[1]?.split("</tbody>")[0] ?? "";
  expect(tbody.split("<tr").slice(1)).toHaveLength(1); // nosec — exactly one row
  expect(tbody).toContain("No scores yet"); // nosec
  // thead always rendered with all four headers
  const thead = html.split("<thead>")[1]?.split("</thead>")[0] ?? "";
  for (const h of ["Rank", "Player", "Score", "Time"]) expect(thead).toContain(h); // nosec
});
