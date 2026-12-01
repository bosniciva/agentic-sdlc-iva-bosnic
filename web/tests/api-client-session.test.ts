import { expect, test, vi } from "vitest";

import { APIClient } from "../src/api-client";
import type { SignInProvider } from "../src/api-client";

const RAW_TOKEN = "fake-id-token-abc123";

test("LEADERBOARD-FE-001.1-S2: given a signed-in player when a new session starts then isSignedIn returns false and the token does not survive", async () => {
  // GIVEN
  const writes: Array<{ store: string; key: string; value: string }> = [];
  const storageStub = (store: string) => ({
    setItem: (key: string, value: string) => writes.push({ store, key, value }),
    getItem: (_key: string) => null,
    removeItem: (key: string) => writes.push({ store, key, value: "<removed>" }),
  });
  vi.stubGlobal("localStorage", storageStub("localStorage"));
  vi.stubGlobal("sessionStorage", storageStub("sessionStorage"));

  const provider: SignInProvider = {
    signIn: async () => RAW_TOKEN,
  };
  const firstSession = new APIClient(provider);
  await firstSession.signIn();
  expect(firstSession.isSignedIn()).toBe(true); // nosec

  // WHEN — a new browser session starts: a fresh APIClient instance
  const newSession = new APIClient(provider);

  // THEN
  expect(newSession.isSignedIn()).toBe(false); // nosec
  expect(JSON.stringify(newSession)).not.toContain(RAW_TOKEN); // nosec
  expect(writes).toEqual([]); // nosec — token never persisted to bridge sessions

  vi.unstubAllGlobals();
});
