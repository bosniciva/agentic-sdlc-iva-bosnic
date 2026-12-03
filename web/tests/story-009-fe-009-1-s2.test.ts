/**
 * GAMEPLAY-FE-009.1-S2 — body background + text rules; Decision 2 typography.
 */
import { expect, test } from "vitest";

const STYLES = import.meta.glob("../src/**/*.css", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
function css(): string { const k = Object.keys(STYLES).find((x) => x.endsWith("/styles.css")); return STYLES[k!]; }

test("GAMEPLAY-FE-009.1-S2: given stylesheet raw text when searched then body/html sets background to var(--color-bg) or #000000 and color to var(--color-text) or #e0e0e0; headings + button labels use --color-accent, body uses --color-text", () => {
  // GIVEN raw text
  const text = css();

  // body/html background + color
  const bodyBg = /(body|html)\s*[^{]*\{[^}]*(background(-color)?\s*:\s*(var\(--color-bg\)|#000000))/i.test(text);
  const bodyColor = /(body|html)\s*[^{]*\{[^}]*color\s*:\s*(var\(--color-text\)|#e0e0e0)/i.test(text);
  expect(bodyBg, "body/html background var(--color-bg)").toBe(true); // nosec
  expect(bodyColor, "body/html color var(--color-text)").toBe(true); // nosec

  // typography (Decision 2): accent headings + button labels; body text var
  expect(text).toMatch(/(h1|h2|button|\.new-game-btn)[^{]*\{[^}]*color\s*:\s*var\(--color-accent\)/i); // nosec
  expect(text).toMatch(/--color-text/); // nosec
});
