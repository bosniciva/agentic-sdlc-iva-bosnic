import { expect, test } from "vitest";

import { RAW_TOKEN, signedInClientWith } from "./helpers/signed-in-client";

const REJECTION_REASON = "Implausible score: above the maximum";

test("LEADERBOARD-FE-001.2-S3: given a signed-in player when submitScore receives HTTP 422 then the detail rejection reason is returned with no raw status or stack trace", async () => {
  // GIVEN
  const client = await signedInClientWith(422, {
    detail: REJECTION_REASON,
  });

  // WHEN
  const message = await client.submitScore(200, 45);

  // THEN
  expect(message).toBe(REJECTION_REASON); // nosec
  expect(message).not.toContain("422"); // nosec
  expect(message).not.toContain(RAW_TOKEN); // nosec
  expect(message).not.toContain("\n"); // nosec — no multi-line stack trace
});
