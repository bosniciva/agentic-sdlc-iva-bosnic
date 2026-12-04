/**
 * GAMEPLAY-STORY-008-S4 / GAMEPLAY-FE-008.3-S1..S4 / OQ-008-001
 * Sign-in state display + sign-out.
 *
 * - `<span class="player-name">` with display name (JWT `name` claim) when signed in
 * - `<button class="sign-out-btn">Sign out</button>` only when signed in
 * - sign-out: APIClient.signOut() drops token; google.accounts.id.disableAutoSelect()
 *   called exactly once via GoogleSignInProvider's INJECTABLE WINDOW (fake window.google.accounts)
 * - game state unchanged; no POST /api/scores
 */
import { expect, test, vi } from "vitest";

import { renderApp, TWO_ENTRIES } from "./helpers/render-app";
import { serialize, findButton, installMiniDom } from "./helpers/minidom";
import { APIClient, type FetchLike } from "../src/api-client";
import { GoogleSignInProvider, type GoogleSignInWindow } from "../src/google-sign-in";

const LEADERBOARD: FetchLike = async (input, init) => {
  if (init?.method === "POST") return { status: 201, json: async () => ({}) };
  if (String(input).includes("leaderboard")) return { status: 200, json: async () => TWO_ENTRIES };
  return { status: 200, json: async () => ({}) };
};

function b64url(o: unknown): string {
  const b = (globalThis as { btoa?: (s: string) => string }).btoa?.(JSON.stringify(o)) ?? "";
  return b.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const JWT_ALICE = `${b64url({ alg: "RS256", typ: "JWT" })}.${b64url({ name: "Alice", sub: "123" })}.sig`;

test("GAMEPLAY-STORY-008-S4: given a signed-in player (name 'Alice' from ID token name claim) in progress when 'Sign out' is activated then APIClient.isSignedIn() is false, google.accounts.id.disableAutoSelect() called exactly once via injected fake window.google.accounts, sign-out button + player name absent, game state unchanged, no POST /api/scores", async () => {
  // GIVEN — real GoogleSignInProvider with INJECTABLE fake window.google.accounts; fake fetch
  const disableAutoSelect = vi.fn();
  let credentialCallback: ((r: { credential?: string }) => void) | undefined;
  const id = {
    initialize: vi.fn((cfg: { callback: (r: { credential?: string }) => void }) => { credentialCallback = cfg.callback; }),
    renderButton: vi.fn(() => { credentialCallback?.({ credential: JWT_ALICE }); }),
    prompt: vi.fn(),
    cancel: vi.fn(),
    disableAutoSelect,
  };
  const fakeWindow = { google: { accounts: { id } } };
  const calls: { url: string; method: string }[] = [];
  const fakeFetch: FetchLike = async (input, init) => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    if (String(input).includes("leaderboard")) return { status: 200, json: async () => TWO_ENTRIES };
    return { status: 201, json: async () => ({}) };
  };
  const provider = new GoogleSignInProvider("test-client-id", fakeWindow as unknown as GoogleSignInWindow);
  const apiClient = new APIClient(provider, fakeFetch, "/api");
  installMiniDom(); // real provider needs a DOM document; renderApp re-installs later
  await apiClient.signIn(); // real provider flow against FAKE window.google.accounts
  expect(apiClient.isSignedIn()).toBe(true); // nosec precondition
  expect(apiClient.playerName()).toBe("Alice"); // nosec — `name` claim

  const postsBefore = calls.filter((c) => c.method === "POST").length;

  const { container, act } = await renderApp({ fetchImpl: fakeFetch, apiClient });

  // signed-in UI: player name + sign-out button; game in progress (not game over)
  let html = serialize(container);
  expect(html).toContain('class="player-name"'); // nosec
  expect(html).toContain("Alice"); // nosec
  const signOut = findButton(container, "sign-out-btn");
  expect(signOut, "<button class='sign-out-btn'>Sign out</button>").not.toBeNull(); // nosec
  expect(signOut!.textContent.trim()).toBe("Sign out"); // nosec
  expect(html).toContain('data-game-over="false"'); // nosec — not game over
  const boardBefore = html.match(/<div class="game-board"[^>]*>/)?.[0] ?? "";

  // WHEN — activate "Sign out"
  await act(async () => { signOut!.click(); });

  // THEN
  expect(apiClient.isSignedIn()).toBe(false); // nosec — token dropped
  expect(disableAutoSelect, "google.accounts.id.disableAutoSelect()").toHaveBeenCalledTimes(1); // nosec
  html = serialize(container);
  expect(findButton(container, "sign-out-btn"), "sign-out button removed").toBeNull(); // nosec
  expect(html).not.toContain('class="sign-out-btn"'); // nosec
  expect(html).not.toContain('class="player-name"'); // nosec
  // game state unchanged (score / lives / game-over)
  const boardAfter = html.match(/<div class="game-board"[^>]*>/)?.[0] ?? "";
  expect(boardAfter).toBe(boardBefore); // nosec — game state unchanged
  // no score submission
  expect(calls.filter((c) => c.method === "POST").length).toBe(postsBefore); // nosec
  expect(calls.some((c) => c.url.includes("/api/scores") && c.method === "POST")).toBe(false); // nosec
});

test("GAMEPLAY-FE-008.3-S1/S2: given signed-in state renders player name + sign-out; signed-out renders neither", async () => {
  // GIVEN signed in
  const signedIn = new APIClient({ signIn: async () => JWT_ALICE }, async () => ({ status: 200, json: async () => [] }), "/api");
  await signedIn.signIn();
  const a = await renderApp({ fetchImpl: LEADERBOARD, apiClient: signedIn });
  expect(serialize(a.container)).toContain('class="player-name"'); // nosec
  expect(findButton(a.container, "sign-out-btn")).not.toBeNull(); // nosec

  // GIVEN signed out
  const b = await renderApp({ fetchImpl: LEADERBOARD, signedIn: false });
  expect(serialize(b.container)).not.toContain('class="player-name"'); // nosec
  expect(findButton(b.container, "sign-out-btn")).toBeNull(); // nosec
});

test("GAMEPLAY-FE-008.3-S3: APIClient.signOut() drops the in-memory token (isSignedIn false), clears player name, calls provider.disableAutoSelect once, no network, no game-state change", async () => {
  // GIVEN signed-in real APIClient + fake provider spy + fetch recorder
  const disableAutoSelect = vi.fn();
  const fetches: unknown[] = [];
  const client = new APIClient(
    { signIn: async () => JWT_ALICE, disableAutoSelect },
    async (i, init) => { fetches.push({ i, init }); return { status: 200, json: async () => [] }; },
    "/api",
  );
  await client.signIn();
  expect(client.isSignedIn()).toBe(true); // nosec
  expect(client.playerName()).toBe("Alice"); // nosec

  // WHEN
  client.signOut();

  // THEN
  expect(client.isSignedIn()).toBe(false); // nosec
  expect(client.playerName()).toBeNull(); // nosec
  expect(disableAutoSelect).toHaveBeenCalledTimes(1); // nosec
  // signOut itself adds no network call (only the earlier sign-in fetch happened)
  expect(fetches.length).toBe(0); // nosec
});

test("GAMEPLAY-FE-008.3-S4: given the player just signed out (isSignedIn false) and game over when submit-score is activated then no POST is sent and the sign-in prompt path runs (signed-out = unsigned)", async () => {
  // GIVEN signed-out (just signed out); game over; fake sign-in for re-prompt
  const posts: unknown[] = [];
  const fakeFetch: FetchLike = async (input, init) => {
    if (init?.method === "POST") { posts.push(1); return { status: 201, json: async () => ({}) }; }
    if (String(input).includes("leaderboard")) return { status: 200, json: async () => TWO_ENTRIES };
    return { status: 200, json: async () => ({}) };
  };
  // fake sign-in provider that CANCELS (so no POST after prompt) — like an unsigned player cancelling
  const apiClient = new APIClient(
    { signIn: async () => { throw new Error("cancelled"); } },
    fakeFetch,
    "/api",
  );
  const { container, act } = await renderApp({
    fetchImpl: fakeFetch,
    apiClient,
    initialGameOver: { score: 500, playTimeSeconds: 30 },
  });

  // WHEN submit-score activated while signed out
  const submit = findButton(container, "submit-score");
  expect(submit).not.toBeNull(); // nosec
  await act(async () => { submit!.click(); });

  // THEN no POST; sign-in prompt shown (same as unsigned per LEADERBOARD-FE-001.1)
  expect(posts.length).toBe(0); // nosec
  expect(serialize(container)).toContain("Please sign in to submit your score"); // nosec
});

test("OQ-008-001 + user requirement: GoogleSignInProvider.disableAutoSelect() calls google.accounts.id.disableAutoSelect() through its injectable window (fake window.google.accounts)", () => {
  // GIVEN a fake window.google.accounts
  const disableAutoSelect = vi.fn();
  const win = { google: { accounts: { id: { disableAutoSelect } } } } as unknown as GoogleSignInWindow;
  const provider = new GoogleSignInProvider("test-client-id", win);

  // WHEN
  provider.disableAutoSelect();

  // THEN — exactly once; nothing else touched
  expect(disableAutoSelect).toHaveBeenCalledTimes(1); // nosec

  // and it is a no-op (no throw) when Google Identity Services is absent
  expect(() => new GoogleSignInProvider("x", {} as GoogleSignInWindow).disableAutoSelect()).not.toThrow(); // nosec
});
