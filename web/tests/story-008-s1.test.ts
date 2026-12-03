/**
 * GAMEPLAY-STORY-008-S1 / GAMEPLAY-FE-008.1
 * One leaderboard section, correct table structure.
 *
 * Reproduced first (RED) through REAL App wiring (production App +
 * SubmissionPanel + SubmissionScreen + LeaderboardScreen + APIClient, fake
 * fetch + fake sign-in): two sections with "Leaderboard" failed; now one.
 */
import { expect, test } from "vitest";

import { renderApp, TWO_ENTRIES } from "./helpers/render-app";
import { serialize, findButton } from "./helpers/minidom";
import type { FetchLike } from "../src/api-client";

const LEADERBOARD_TWO: FetchLike = async (input, init) => {
  if (init?.method === "POST") return { status: 201, json: async () => ({}) };
  if (String(input).includes("leaderboard")) return { status: 200, json: async () => TWO_ENTRIES };
  return { status: 200, json: async () => ({}) };
};

test("GAMEPLAY-STORY-008-S1: given GET /api/leaderboard returns two entries when the player clicks 'Leaderboard' on the real App wiring then exactly one <section class='leaderboard-panel'> exists with a <table class='leaderboard-table'> thead 'Rank','Player','Score','Time', tbody of exactly 2 rows, first row rank 1 + highest score, no double numbering, no <ol>", async () => {
  // GIVEN — real App; GET /api/leaderboard returns two entries; a game-over panel exists
  const { container, act } = await renderApp({
    fetchImpl: LEADERBOARD_TWO,
    initialGameOver: { score: 500, playTimeSeconds: 30 },
  });

  // WHEN — the player clicks the real "Leaderboard" control
  const button = findButton(container, "open-leaderboard");
  expect(button, "a 'Leaderboard' control must be rendered").not.toBeNull(); // nosec
  await act(async () => { button!.click(); });

  // THEN
  const html = serialize(container);
  // exactly one leaderboard section
  expect(html.match(/class="leaderboard-panel"/g)?.length ?? 0, html).toBe(1); // nosec
  // one table
  expect(html.match(/class="leaderboard-table"/g)?.length ?? 0, html).toBe(1); // nosec
  // thead cells in order
  const thead = html.split("<thead>")[1]?.split("</thead>")[0] ?? "";
  for (const label of ["Rank", "Player", "Score", "Time"]) expect(thead).toContain(label); // nosec
  expect(thead.indexOf("Rank")).toBeLessThan(thead.indexOf("Player")); // nosec
  expect(thead.indexOf("Player")).toBeLessThan(thead.indexOf("Score")); // nosec
  expect(thead.indexOf("Score")).toBeLessThan(thead.indexOf("Time")); // nosec
  // tbody exactly 2 rows
  const tbody = html.split("<tbody>")[1]?.split("</tbody>")[0] ?? "";
  const rows = tbody.split('class="leaderboard-row"').slice(1);
  expect(rows).toHaveLength(2); // nosec
  // first row: rank 1 + highest score
  expect(rows[0]).toContain(">1<"); // nosec — rank cell
  expect(rows[0]).toContain("Alice"); // nosec
  expect(rows[0]).toContain("1200"); // nosec
  // no double numbering, no <ol>
  expect(html).not.toMatch(/1\.\s*1\./); // nosec — no `1. 1.`
  expect(html).not.toContain("1. Alice"); // nosec — no `1. ` prefix
  expect(html).not.toContain("<ol"); // nosec — not an ordered list
  // row keyed by rank is a rendering concern; assert one <tr> per rank
  expect(tbody).toContain(">1<"); // nosec
  expect(tbody).toContain(">2<"); // nosec
});
