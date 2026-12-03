/**
 * GAMEPLAY-STORY-009-S3 / GAMEPLAY-FE-009.1-S4
 * Button state rules in the stylesheet raw text: :hover -> --color-btn-hover
 * (or #ffd700); :focus-visible -> outline-width >= 2px.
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

test("GAMEPLAY-STORY-009-S3: given the stylesheet raw text when searched for button state rules then a :hover rule references --color-btn-hover (or #ffd700) and a :focus-visible rule declares outline-width of 2px or more", () => {
  // GIVEN raw stylesheet text
  const text = css();

  // WHEN + THEN — :hover on a button class or button element -> accent hover var/value
  const hoverRules = text.match(/[^{}]*button[^{}]*:hover[^{}]*\{[^}]*\}|[^{}]*\.[\w-]+:hover[^{}]*\{[^}]*\}/gi) ?? [];
  const anyHover = /:hover\s*\{[^}]*(var\(--color-btn-hover\)|#ffd700)/i.test(text) ||
    hoverRules.some((r) => /var\(--color-btn-hover\)|#ffd700/i.test(r));
  expect(anyHover, "a :hover rule references --color-btn-hover or #ffd700").toBe(true); // nosec

  // :focus-visible with outline-width >= 2px
  const focusBlocks = text.match(/[^{}]*:focus-visible[^{}]*\{[^}]*\}/gi) ?? [];
  expect(focusBlocks.length, "a :focus-visible rule exists").toBeGreaterThan(0); // nosec
  const has2px = focusBlocks.some((b) => {
    const m = b.match(/outline(?:-width)?\s*:\s*([^;}]*)/i);
    if (!m) return false;
    const value = m[1];
    const width = value.match(/(\d+(?:\.\d+)?)px/i);
    // outline shorthand `2px solid ...` or explicit outline-width
    if (/outline-width/i.test(b)) return Number(b.match(/outline-width\s*:\s*(\d+(?:\.\d+)?)/i)?.[1] ?? "0") >= 2;
    return width ? Number(width[1]) >= 2 : false;
  });
  expect(has2px, "a :focus-visible rule declares outline-width >= 2px").toBe(true); // nosec
});
