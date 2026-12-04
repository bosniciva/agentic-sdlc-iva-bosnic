/**
 * GAMEPLAY-STORY-009-S4 / GAMEPLAY-FE-009.1-S5
 * Leaderboard table readability: zebra rows OR cell borders, in raw CSS.
 */
import { expect, test } from "vitest";

const STYLES = import.meta.glob("../src/**/*.css", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

function css(): string {
  const key = Object.keys(STYLES).find((k) => k.endsWith("/styles.css"));
  return STYLES[key!];
}

test("GAMEPLAY-STORY-009-S4: given the stylesheet raw text when searched for table row rules then at least one of .leaderboard-table tr:nth-child(even|odd) background var(--color-row-alt), or .leaderboard-table td/th border var(--color-border), is present", () => {
  // GIVEN raw stylesheet text
  const text = css();

  // WHEN + THEN — zebra OR border
  const zebra = /\.leaderboard-table\s+tr:nth-child\((even|odd)\)\s*\{[^}]*(background|background-color)\s*:\s*(var\(--color-row-alt\)|#111111)/i.test(text);
  const border = /\.leaderboard-table\s+(td|th)[^{]*\{[^}]*border\s*:[^;}]*(var\(--color-border\)|#333333)/i.test(text);
  expect(zebra || border, "zebra rows or cell borders").toBe(true); // nosec
  // also confirm the palette vars they reference are declared
  expect(text).toMatch(/--color-row-alt\s*:\s*#111111/i); // nosec
  expect(text).toMatch(/--color-border\s*:\s*#333333/i); // nosec
});
