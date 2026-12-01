import { expect, test } from "vitest";

import { APIClient } from "../src/api-client";
import type { SignInProvider } from "../src/api-client";

const RAW_TOKEN = "fake-id-token-abc123";

test("LEADERBOARD-FE-001.2-S3: given a signed-in player when submitScore receives a schema-error 422 with detail as a list then a generic rejection message is returned and the raw list is never displayed", async () => {
  // GIVEN
  const provider: SignInProvider = {
    signIn: async () => RAW_TOKEN,
  };
  const schemaErrors = [
    {
      type: "missing",
      loc: ["body", "play_time_seconds"],
      msg: "Field required",
    },
  ];
  const fakeFetch = async () => ({
    status: 422,
    json: async () => ({ detail: schemaErrors }),
  }) as Response;
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();

  // WHEN
  const message = await client.submitScore(200, 45);

  // THEN
  expect(message).toBe("Your score was rejected."); // nosec
  expect(message).not.toContain("422"); // nosec
  expect(message).not.toContain("[object Object]"); // nosec
  expect(message).not.toContain("play_time_seconds"); // nosec
  expect(message).not.toContain(JSON.stringify(schemaErrors)); // nosec
});
