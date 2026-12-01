import { expect, test, vi } from "vitest";

import { APIClient } from "../src/api-client";
import type { SignInProvider } from "../src/api-client";
import { stubSessionEnv } from "./helpers/stub-storage";

const RAW_TOKEN = "fake-id-token-abc123";

test("LEADERBOARD-FE-001.1-S2: given a signed-in player when a new session starts then isSignedIn returns false and the token does not survive", async () => {
  // GIVEN
  const { writes } = stubSessionEnv(false);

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
