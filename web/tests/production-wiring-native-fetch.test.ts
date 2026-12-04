/**
 * Issue #13 — real production wiring App builds, APIClient DEFAULT fetch.
 *
 * No fetch is injected anywhere (App calls `new APIClient(provider,
 * undefined, API_BASE_URL)`). `globalThis.fetch` is stubbed to throw
 * TypeError unless `this === globalThis`. Proves BOTH the leaderboard load
 * and the score POST reach the native-style stub with correct `this` and
 * same-origin `/api/leaderboard` + `/api/scores`. NOTE: docs not edited.
 */
import { expect, test, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// run effects synchronously (no DOM in node test env)
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useEffect: (fn: () => void | (() => void)) => {
      fn();
    },
  };
});

// capture onSubmit from the real SubmissionPanel (no DOM to click); child is not a mocked API layer
const captured = vi.hoisted(() => ({ onSubmit: null as null | (() => void) }));
vi.mock("../src/submission-screen", () => ({
  SubmissionScreen: (props: { onSubmit: () => void }) => {
    captured.onSubmit = props.onSubmit;
    return null;
  },
}));

import { API_BASE_URL, APIClient, LEADERBOARD_URL } from "../src/api-client";
import { LeaderboardScreen } from "../src/leaderboard-view";
import { SubmissionPanel } from "../src/submission-panel";

interface NativeFetchCall {
  input: unknown;
  init: RequestInit | undefined;
  thisArg: unknown;
}

test("GAMEPLAY-STORY-006: given real production wiring App builds (APIClient with default native fetch; LeaderboardScreen; SubmissionPanel) and globalThis.fetch stubbed to throw unless this === globalThis when the leaderboard loads and the score is submitted then both call the stub with correct this and URLs /api/leaderboard and /api/scores #13-S5", async () => {
  // GIVEN
  const originalFetch = globalThis.fetch;
  const calls: NativeFetchCall[] = [];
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
    // EXACTLY App.tsx construction; NOTHING injected for fetch; fake sign-in
    // provider (project rule; real Google can't run in tests); same props.
    const apiClient = new APIClient(
      { signIn: async () => "fake-id-token-abc123" },
      undefined,
      API_BASE_URL,
    );
    await apiClient.signIn();

    // WHEN — render as App does; leaderboard fetches on mount; submit once
    renderToStaticMarkup(
      createElement(
        "main",
        null,
        createElement(LeaderboardScreen, {
          client: apiClient,
          leaderboardUrl: LEADERBOARD_URL,
        }),
        createElement(SubmissionPanel, {
          client: apiClient,
          score: 900,
          playTimeSeconds: 45,
          onNewGame: () => {},
          leaderboardUrl: LEADERBOARD_URL,
        }),
      ),
    );
    captured.onSubmit?.(); // player activates "Submit score"
    await new Promise((resolve) => setTimeout(resolve, 0));

    // THEN — both reached the native-style stub with correct `this`
    const leaderboard = calls.filter((c) => c.input === `${API_BASE_URL}/leaderboard`);
    const scorePosts = calls.filter(
      (c) => c.input === `${API_BASE_URL}/scores` && c.init?.method === "POST",
    );
    expect(leaderboard).toHaveLength(1); // nosec
    expect(leaderboard[0].input).toBe("/api/leaderboard"); // nosec
    expect(leaderboard[0].thisArg).toBe(globalThis); // nosec
    expect(scorePosts).toHaveLength(1); // nosec
    expect(scorePosts[0].input).toBe("/api/scores"); // nosec
    expect(scorePosts[0].thisArg).toBe(globalThis); // nosec
    expect(calls.every((c) => c.thisArg === globalThis)).toBe(true); // nosec
    expect(JSON.stringify(calls.map((c) => ({ input: c.input, init: c.init })))).not.toContain("localhost:8000"); // nosec
  } finally {
    globalThis.fetch = originalFetch;
  }
});
