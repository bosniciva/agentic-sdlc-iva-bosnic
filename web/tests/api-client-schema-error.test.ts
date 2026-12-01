import { expect, test } from "vitest";

import { signedInClientWith } from "./helpers/signed-in-client";

const SCHEMA_ERRORS = [
  {
    type: "missing",
    loc: ["body", "play_time_seconds"],
    msg: "Field required",
  },
];

test("LEADERBOARD-FE-001.2-S3: given a signed-in player when submitScore receives a schema-error 422 with detail as a list then a generic rejection message is returned and the raw list is never displayed", async () => {
  // GIVEN
  const client = await signedInClientWith(422, { detail: SCHEMA_ERRORS });

  // WHEN
  const message = await client.submitScore(200, 45);

  // THEN
  expect(message).toBe("Your score was rejected."); // nosec
  expect(message).not.toContain("422"); // nosec
  expect(message).not.toContain("[object Object]"); // nosec
  expect(message).not.toContain("play_time_seconds"); // nosec
  expect(message).not.toContain(JSON.stringify(SCHEMA_ERRORS)); // nosec
});
