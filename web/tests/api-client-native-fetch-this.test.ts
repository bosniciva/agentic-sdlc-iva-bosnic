/**
 * Issue #13 — default native fetch must be called with `this === globalThis`.
 *
 * `APIClient` stores `globalThis.fetch` in a private field and later calls
 * `this.#fetch(...)`. Called as a method, native browser `window.fetch`
 * receives `this = APIClient` and the browser throws
 * `TypeError: 'fetch' called on an object that does not implement interface
 * Window. [Illegal invocation]`. No request ever leaves the browser —
 * matching "Could not load leaderboard" + "submission failed, try again"
 * with an EMPTY api log. Every other test injects a fake fetch, so only a
 * test with NO injected fetch, against a stub that enforces `this`, catches
 * it. NOTE: docs are not edited (issue #13).
 */
import { expect, test } from "vitest";

import { APIClient, SCORE_SUBMITTED_MESSAGE } from "../src/api-client";

/** One recorded native-fetch-style invocation. */
interface NativeFetchCall {
  input: unknown;
  init: RequestInit | undefined;
  thisArg: unknown;
}

test("#13-S4: given real APIClient built with ONLY a fake SignInProvider (no injected fetch) and globalThis.fetch stubbed to throw TypeError unless called with this === globalThis (like a browser) when loadLeaderboard() and submitScore() are called then both reach the stub with correct this and succeed", async () => {
  // GIVEN
  const originalFetch = globalThis.fetch;
  const calls: NativeFetchCall[] = [];
  // Browser-like native fetch: Illegal invocation unless `this` is the global.
  const nativeLikeFetch = function (
    this: unknown,
    input: unknown,
    init?: RequestInit,
  ): Promise<unknown> {
    if (this !== globalThis) {
      return Promise.reject(
        new TypeError(
          "'fetch' called on an object that does not implement interface Window. [Illegal invocation]",
        ),
      );
    }
    calls.push({ input, init, thisArg: this });
    if (init?.method === "POST") {
      return Promise.resolve({ status: 201, json: async () => ({ id: 1 }) });
    }
    return Promise.resolve({ status: 200, json: async () => [] });
  };
  globalThis.fetch = nativeLikeFetch as unknown as typeof globalThis.fetch;
  try {
    // real APIClient; ONLY a fake SignInProvider; NO injected fetch
    const client = new APIClient({ signIn: async () => "fake-id-token-abc123" });
    await client.signIn();

    // WHEN — no injected fetch anywhere
    const entries = await client.loadLeaderboard(); // must not reject
    const message = await client.submitScore(100, 30); // must not return generic failure

    // THEN
    expect(entries).toEqual([]); // nosec
    expect(message).toBe(SCORE_SUBMITTED_MESSAGE); // nosec — reached stub with correct `this`
    expect(calls).toHaveLength(2); // nosec
    // leaderboard GET
    expect(calls[0].input).toBe("/api/leaderboard"); // nosec
    expect(calls[0].thisArg).toBe(globalThis); // nosec — correct `this`
    // score POST
    expect(calls[1].input).toBe("/api/scores"); // nosec
    expect(calls[1].init?.method).toBe("POST"); // nosec
    expect(calls[1].thisArg).toBe(globalThis); // nosec — correct `this`
    expect(calls.every((c) => c.thisArg === globalThis)).toBe(true); // nosec
  } finally {
    globalThis.fetch = originalFetch;
  }
});
