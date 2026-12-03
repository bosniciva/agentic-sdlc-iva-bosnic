/**
 * GAMEPLAY-STORY-009-S1 / GAMEPLAY-FE-009.1-S1
 * One stylesheet (web/src/styles.css) declares all six colour variables with
 * the specified values; read as RAW TEXT via Vite import.meta.glob ?raw
 * (no browser), matching the existing no-direct-api-localhost pattern.
 */
import { expect, test } from "vitest";

/** All stylesheets, loaded as raw text at build time (no node fs). */
const STYLES = import.meta.glob("../src/**/*.css", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

/** Single arcade stylesheet per user requirement: web/src/styles.css. */
function stylesheet(): string {
  const key = Object.keys(STYLES).find((k) => k.endsWith("/styles.css"));
  expect(key, `expected web/src/styles.css; found ${Object.keys(STYLES).join(",")}`).toBeTruthy(); // nosec
  return STYLES[key!];
}

const REQUIRED_VARIABLES: Record<string, string> = {
  "--color-bg": "#000000",
  "--color-text": "#e0e0e0",
  "--color-accent": "#ffcc00",
  "--color-btn-hover": "#ffd700",
  "--color-row-alt": "#111111",
  "--color-border": "#333333",
};

test("GAMEPLAY-STORY-009-S1: given the arcade stylesheet read as raw text when searched then all six variables (--color-bg #000000, --color-text #e0e0e0, --color-accent #ffcc00, --color-btn-hover #ffd700, --color-row-alt #111111, --color-border #333333) are declared with specified values", () => {
  // GIVEN — raw stylesheet text
  const css = stylesheet();

  // WHEN + THEN
  for (const [name, value] of Object.entries(REQUIRED_VARIABLES)) {
    // `name: value` declared (allow whitespace), e.g. `--color-bg: #000000`
    const re = new RegExp(`${name.replace(/-/g, "\\-")}\\s*:\\s*${value}`, "i");
    expect(css, `${name}: ${value}`).toMatch(re); // nosec
  }
});
