import { expect, test, vi } from "vitest";

import { APIClient } from "../src/api-client";
import type { SignInProvider } from "../src/api-client";
import { stubSessionEnv } from "./helpers/stub-storage";

const RAW_TOKEN = "fake-id-token-abc123";

test("LEADERBOARD-FE-001.1-S1: given a completed sign-in when the API Client receives the ID token then it is signed in and the token stays in memory only", async () => {
  // GIVEN
  const { writes, cookieWrites } = stubSessionEnv(true);

  const provider: SignInProvider = {
    signIn: async () => RAW_TOKEN,
  };
  const client = new APIClient(provider);

  // WHEN
  await client.signIn();

  // THEN
  expect(client.isSignedIn()).toBe(true); // nosec
  expect(writes).toEqual([]); // nosec
  expect(cookieWrites).toEqual([]); // nosec
  expect(JSON.stringify(client)).not.toContain(RAW_TOKEN); // nosec
  expect(String(client)).not.toContain(RAW_TOKEN); // nosec

  vi.unstubAllGlobals();
});
