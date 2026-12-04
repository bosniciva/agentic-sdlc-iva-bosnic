/**
 * Issue #13 — nothing in browser code may call `http://localhost:8000`
 * directly. The SPA is served by Caddy on :8080; ONLY `/api/*` is proxied
 * to the api service (web/Caddyfile), and the api has no CORS. Every
 * browser→API URL must derive from the single `API_BASE_URL` constant
 * (`/api`), which tests inject exactly as production does.
 */
import { expect, test } from "vitest";

import { API_BASE_URL, LEADERBOARD_URL } from "../src/api-client";

/** All browser source files, loaded as raw text at build time (no node fs). */
const SOURCES = import.meta.glob("../src/**/*.{ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

test("LEADERBOARD-FE-001.2: given the real production wiring when scanning all browser code then no call to http://localhost:8000 exists and every API URL derives from the single API_BASE_URL constant #13-S3", () => {
  // GIVEN
  const entries = Object.entries(SOURCES);

  // WHEN
  const offenders = entries
    .filter(([, content]) => content.includes("localhost:8000"))
    .map(([name]) => name);

  // THEN
  expect(offenders).toEqual([]); // nosec
  expect(entries.length).toBeGreaterThan(0); // nosec — scan actually saw sources
  // one single base-URL constant; same-origin; Caddy /api proxy
  expect(API_BASE_URL).toBe("/api"); // nosec
  expect(LEADERBOARD_URL).toBe(`${API_BASE_URL}/leaderboard`); // nosec
});
