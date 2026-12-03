/**
 * GAMEPLAY-FE-008.1-S4 — "Leaderboard" button does not add a second section;
 * the single section is scrolled into view.
 */
import { expect, test } from "vitest";

import { renderApp, TWO_ENTRIES } from "./helpers/render-app";
import { serialize, findButton } from "./helpers/minidom";
import type { FetchLike } from "../src/api-client";

const LEADERBOARD: FetchLike = async (input) =>
  String(input).includes("leaderboard") ? { status: 200, json: async () => TWO_ENTRIES } : { status: 200, json: async () => ({}) };

test("GAMEPLAY-FE-008.1-S4: given the page rendered once and the leaderboard section is present when the 'Leaderboard' button is activated then the DOM still contains exactly one <section class='leaderboard-panel'> and scrollIntoView is called on it (or a visibility class change)", async () => {
  // GIVEN rendered once; one leaderboard present
  const { container, act, document } = await renderApp({ fetchImpl: LEADERBOARD, initialGameOver: { score: 500, playTimeSeconds: 30 } });
  expect(serialize(container).match(/class="leaderboard-panel"/g)?.length ?? 0).toBe(1); // nosec precondition

  const section = document.querySelector(".leaderboard-panel") as unknown as { scrolledIntoView: number };
  const before = section.scrolledIntoView;

  // WHEN — activate "Leaderboard"
  const button = findButton(container, "open-leaderboard");
  expect(button).not.toBeNull(); // nosec
  await act(async () => { button!.click(); });

  // THEN — still exactly one section; scrolled into view
  expect(serialize(container).match(/class="leaderboard-panel"/g)?.length ?? 0).toBe(1); // nosec
  expect(section.scrolledIntoView, "scrollIntoView called on section").toBeGreaterThan(before); // nosec
});
