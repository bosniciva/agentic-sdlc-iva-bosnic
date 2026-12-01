import { expect, test } from "vitest";

import { APIClient } from "../src/api-client";
import type { SignInProvider } from "../src/api-client";

const RAW_TOKEN = "fake-id-token-abc123";
const REJECTION_REASON = "Implausible score: above the maximum";

test("LEADERBOARD-FE-001.2-S3: given a signed-in player when submitScore receives HTTP 422 then the detail rejection reason is returned with no raw status or stack trace", async () => {
  // GIVEN
  const provider: SignInProvider = {
    signIn: async () => RAW_TOKEN,
  };
  const fakeFetch = async () => ({
    status: 422,
    json: async () => ({ detail: REJECTION_REASON }),
  }) as Response;
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();

  // WHEN
  const message = await client.submitScore(200, 45);

  // THEN
  expect(message).toBe(REJECTION_REASON); // nosec
  expect(message).not.toContain("422"); // nosec
  expect(message).not.toContain(RAW_TOKEN); // nosec
  expect(message).not.toContain("\n"); // nosec — no multi-line stack trace
});
