import { expect, test } from "vitest";

import {
  RAW_TOKEN,
  signedInClientWithNetworkError,
} from "./helpers/signed-in-client";

test("LEADERBOARD-FE-001.2-S4: given a signed-in player when the submission network request fails with no response then a retry offer is returned with no raw error, stack trace or token", async () => {
  // GIVEN
  const client = await signedInClientWithNetworkError();

  // WHEN
  const message = await client.submitScore(200, 45);

  // THEN
  expect(message).toBe("submission failed, try again"); // nosec — GAMEPLAY-STORY-006 Decision 2 exact text
  expect(message).not.toContain("Failed to fetch"); // nosec
  expect(message).not.toContain("Error"); // nosec
  expect(message).not.toContain("\n"); // nosec — no multi-line stack trace
  expect(message).not.toContain(RAW_TOKEN); // nosec
});
