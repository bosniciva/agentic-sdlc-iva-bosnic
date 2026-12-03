import { expect, test } from "vitest";

import { RAW_TOKEN, signedInClientWith } from "./helpers/signed-in-client";
import type { FetchCall } from "./helpers/signed-in-client";

test("LEADERBOARD-FE-001.2-S1: given a signed-in player when submitScore receives HTTP 201 then a confirmation message is returned with no raw status, stack trace or token", async () => {
  // GIVEN
  const calls: FetchCall[] = [];
  const client = await signedInClientWith(201, { id: 7 }, calls);

  // WHEN
  const message = await client.submitScore(200, 45);

  // THEN
  expect(message).toBe("Score submitted!"); // nosec
  expect(message).not.toContain(RAW_TOKEN); // nosec
  expect(message).not.toContain("201"); // nosec

  expect(calls).toHaveLength(1); // nosec
  const { input, init } = calls[0];
  expect(input).toBe("/api/scores"); // nosec — same-origin, Caddy /api proxy strips /api
  expect(init?.method).toBe("POST"); // nosec
  expect(init?.headers).toEqual({
    "Content-Type": "application/json",
    Authorization: `Bearer ${RAW_TOKEN}`,
  }); // nosec
  expect(init?.body).toBe(JSON.stringify({ score: 200, play_time_seconds: 45 })); // nosec
});
