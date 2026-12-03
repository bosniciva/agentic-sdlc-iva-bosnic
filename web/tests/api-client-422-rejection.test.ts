import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { APIClient } from "../src/api-client";
import type { FetchCall } from "./helpers/signed-in-client";

test("LEADERBOARD-FE-004.1-S1: given a submission with score 6000 was sent and the API answered 422 with score is not plausible (max 5800) when the API Client processes the response then the SPA shows a rejection message containing score and 5800 with no uncaught exception", async () => {
  // GIVEN
  const provider = { signIn: async () => "fake-id-token-abc123" };
  const calls: FetchCall[] = [];
  const fakeFetch = async (input: string, init?: RequestInit) => {
    calls.push({ input, init });
    return {
      status: 422,
      json: async () => ({ detail: "score is not plausible (max 5800)" }),
    };
  };
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();

  // WHEN
  const message = await client.submitScore(6000, 45); // no uncaught exception

  // THEN
  expect(message).toContain("score"); // nosec
  expect(message).toContain("5800"); // nosec — the bound
  const { SubmissionMessage } = await import("../src/submission-message");
  const html = renderToStaticMarkup(createElement(SubmissionMessage, { message }));
  expect(html).toContain("score"); // nosec
  expect(html).toContain("5800"); // nosec
  expect(html).not.toContain("422"); // nosec — no raw status
  expect(message).not.toContain("fake-id-token-abc123"); // nosec
  // rejection message is exactly the API detail
  expect(message).toBe("score is not plausible (max 5800)"); // nosec
  expect(calls).toHaveLength(1); // nosec
});
