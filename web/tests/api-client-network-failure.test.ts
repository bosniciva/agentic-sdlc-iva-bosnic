import { expect, test } from "vitest";

import { APIClient } from "../src/api-client";
import type { SignInProvider } from "../src/api-client";

const RAW_TOKEN = "fake-id-token-abc123";

test("LEADERBOARD-FE-001.2-S4: given a signed-in player when the submission network request fails with no response then a retry offer is returned with no raw error, stack trace or token", async () => {
  // GIVEN
  const provider: SignInProvider = {
    signIn: async () => RAW_TOKEN,
  };
  const fakeFetch = async () => {
    throw new Error("Failed to fetch");
  };
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();

  // WHEN
  const message = await client.submitScore(200, 45);

  // THEN
  expect(message).toBe("Submission failed. Try again?"); // nosec
  expect(message).not.toContain("Failed to fetch"); // nosec
  expect(message).not.toContain("Error"); // nosec
  expect(message).not.toContain("\n"); // nosec — no multi-line stack trace
  expect(message).not.toContain(RAW_TOKEN); // nosec
});
