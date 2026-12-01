import { expect, test, vi } from "vitest";

import { APIClient } from "../src/api-client";
import type { SignInProvider } from "../src/api-client";

const RAW_TOKEN = "fake-id-token-abc123";

type FetchCall = {
  input: string;
  init: RequestInit | undefined;
};

test("LEADERBOARD-FE-001.2-S1: given a signed-in player when submitScore receives HTTP 201 then a confirmation message is returned with no raw status, stack trace or token", async () => {
  // GIVEN
  const provider: SignInProvider = {
    signIn: async () => RAW_TOKEN,
  };
  const calls: FetchCall[] = [];
  const fakeFetch = async (input: string, init?: RequestInit) => {
    calls.push({ input, init });
    return {
      status: 201,
      json: async () => ({ id: 7 }),
    } as Response;
  };
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();

  // WHEN
  const message = await client.submitScore(200, 45);

  // THEN
  expect(message).toBe("Score submitted!"); // nosec
  expect(message).not.toContain(RAW_TOKEN); // nosec
  expect(message).not.toContain("201"); // nosec

  expect(calls).toHaveLength(1); // nosec
  const { input, init } = calls[0];
  expect(input).toBe("/scores"); // nosec
  expect(init?.method).toBe("POST"); // nosec
  expect(init?.headers).toEqual({
    "Content-Type": "application/json",
    Authorization: `Bearer ${RAW_TOKEN}`,
  }); // nosec
  expect(init?.body).toBe(JSON.stringify({ score: 200, play_time_seconds: 45 })); // nosec
});
