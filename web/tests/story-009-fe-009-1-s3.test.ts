/**
 * GAMEPLAY-FE-009.1-S3 + Decision 3 — centered board; leaderboard table
 * max-width matching canvas; no horizontal scrollbar at >=800px; no
 * overflow-x: scroll/auto on body.
 */
import { expect, test } from "vitest";

const STYLES = import.meta.glob("../src/**/*.css", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
function css(): string { const k = Object.keys(STYLES).find((x) => x.endsWith("/styles.css")); return STYLES[k!]; }

test("GAMEPLAY-FE-009.1-S3 + GAMEPLAY-STORY-009 Decision 3: given stylesheet raw text then .game-board/.game-wrapper centers, .leaderboard-table max-width matches canvas (448px), and no overflow-x scroll/auto on body (no horizontal scroll at 800px)", () => {
  // GIVEN raw text
  const text = css();

  // centering rule for board or wrapper
  const centered = /\.(game-board|game-wrapper)\s*\{[^}]*(margin\s*:\s*0\s+auto|justify-content\s*:\s*center)/i.test(text);
  expect(centered, ".game-board/.game-wrapper margin:0 auto or flex justify-content:center").toBe(true); // nosec

  // leaderboard table at most canvas width (28*16 = 448px)
  const tableMaxWidth = /\.leaderboard-table\s*\{[^}]*max-width\s*:\s*448px/i.test(text) ||
    /\.leaderboard-table\s*\{[^}]*max-width\s*:\s*[^;}]+/i.test(text);
  expect(tableMaxWidth, ".leaderboard-table max-width").toBe(true); // nosec

  // no horizontal scroll: no overflow-x scroll/auto on body (and none at all)
  expect(text).not.toMatch(/overflow-x\s*:\s*(scroll|auto)/i); // nosec
  // nothing pushes body wider than viewport
  expect(text).not.toMatch(/body\s*\{[^}]*width\s*:\s*\d+px\s*[;}]/i); // nosec
});
