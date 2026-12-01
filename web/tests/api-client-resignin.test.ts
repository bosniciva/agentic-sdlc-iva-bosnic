import { expect, test } from "vitest";

import { APIClient } from "../src/api-client";
import type { SignInProvider } from "../src/api-client";

const RAW_TOKEN = "fake-id-token-abc123";

test("LEADERBOARD-FE-001.2-S2: given a signed-in player when submitScore receives HTTP 401 then a re-sign-in prompt is returned with no raw status, stack trace or token", async () => {
  // GIVEN
  const provider: SignInProvider = {
    signIn: async () => RAW_TOKEN,
  };
  const fakeFetch = async () => ({
    status: 401,
    json: async () => ({ detail: "Not authenticated" }),
  }) as Response;
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();

  // WHEN
  const message = await client.submitScore(200, 45);

  // THEN
  expect(message).toBe("Please sign in to submit your score"); // nosec
  expect(message).not.toContain("401"); // nosec
  expect(message).not.toContain(RAW_TOKEN); // nosec
  expect(message).not.toContain("\n"); // nosec — no multi-line stack trace
});
