/**
 * GAMEPLAY-STORY-009-S2 / GAMEPLAY-FE-009.2-S1..S2
 * Class-name contract + no inline colour values + stylesheet imported.
 *
 * - raw source scan (Vite import.meta.glob ?raw)
 * - class names checked in RENDERED markup (real App, fake fetch + sign-in)
 */
import { expect, test } from "vitest";

import { renderApp, TWO_ENTRIES } from "./helpers/render-app";
import { serialize } from "./helpers/minidom";
import type { FetchLike } from "../src/api-client";

const SOURCES = import.meta.glob("../src/**/*.{ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const COMPONENT_SOURCES = Object.entries(SOURCES).filter(
  ([name]) => !name.endsWith(".d.ts"),
);

const REQUIRED_CLASSES = [
  "game-wrapper",
  "game-board",
  "leaderboard-panel",
  "leaderboard-table",
  "new-game-btn",
  "sign-out-btn",
  "player-name",
] as const;

const LEADERBOARD: FetchLike = async (input) =>
  String(input).includes("leaderboard")
    ? { status: 200, json: async () => TWO_ENTRIES }
    : { status: 200, json: async () => ({}) };

test("GAMEPLAY-STORY-009-S2 (raw source): given component source files read as raw text then no inline colour value (style=...hex or rgb(...)) exists, and all required class names appear, and the stylesheet is imported", () => {
  // GIVEN raw sources
  const all = COMPONENT_SOURCES.map(([, c]) => c).join("\n");
  expect(COMPONENT_SOURCES.length, "scan saw sources").toBeGreaterThan(0); // nosec

  // THEN no inline colour values in any style prop (OQ-009-001)
  const inlineColor = /style=\{[^}]*(#[0-9a-fA-F]{3,8}|rgb\(|rgba\()/;
  for (const [name, content] of COMPONENT_SOURCES) {
    expect(content.match(inlineColor), `${name} has inline colour`).toBeNull(); // nosec
  }
  expect(all, "no inline style=...hex/rgb anywhere").not.toMatch(inlineColor); // nosec

  // class-name contract (Decision 6)
  for (const cls of REQUIRED_CLASSES) {
    expect(all, `class ${cls} used in a component`).toContain(cls); // nosec
  }

  // one stylesheet imported (web/src/styles.css; not inline colours)
  expect(all).toMatch(/import\s+.*["'][^"']*styles\.css["']/); // nosec
  // no inline colour assigned to any element anywhere
  expect(all).not.toMatch(/style=\{[^}]*color/i); // nosec
});

test("GAMEPLAY-STORY-009-S2 (rendered markup): given the real App rendered with fake fetch + fake sign-in then required class names appear in the rendered markup", async () => {
  // GIVEN rendered production components
  const { container, act, apiClient } = await renderApp({ fetchImpl: LEADERBOARD, signedIn: true });

  // WHEN (a signed-in player; leaderboard loaded) — act flushes effects
  const html = serialize(container);

  // THEN classes present in rendered output
  expect(html).toContain("game-wrapper"); // nosec
  expect(html).toContain("game-board"); // nosec
  expect(html).toContain("leaderboard-panel"); // nosec
  expect(html).toContain("leaderboard-table"); // nosec
  expect(html).toContain("new-game-btn"); // nosec
  expect(html).toContain("sign-out-btn"); // nosec
  expect(html).toContain("player-name"); // nosec

  // no inline colour in rendered markup
  expect(html).not.toMatch(/style="[^"]*(#[0-9a-fA-F]{3,8}|rgb\()/); // nosec
  expect(html).not.toContain("style="); // nosec

  // (keep `act` + apiClient referenced; no game-state assertions here)
  void act;
  void apiClient;
});
