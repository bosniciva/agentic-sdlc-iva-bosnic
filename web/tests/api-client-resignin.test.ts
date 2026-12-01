import { expect, test } from "vitest";

import { RAW_TOKEN, signedInClientWith } from "./helpers/signed-in-client";

test("LEADERBOARD-FE-001.2-S2: given a signed-in player when submitScore receives HTTP 401 then a re-sign-in prompt is returned with no raw status, stack trace or token", async () => {
  // GIVEN
  const client = await signedInClientWith(401, {
    detail: "Not authenticated",
  });

  // WHEN
  const message = await client.submitScore(200, 45);

  // THEN
  expect(message).toBe("Please sign in to submit your score"); // nosec
  expect(message).not.toContain("401"); // nosec
  expect(message).not.toContain(RAW_TOKEN); // nosec
  expect(message).not.toContain("\n"); // nosec — no multi-line stack trace
});
