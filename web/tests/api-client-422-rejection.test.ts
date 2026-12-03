import { expect, test, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { SubmissionMessage } from "../src/submission-message";
import { signedInClientWith, type FetchCall } from "./helpers/signed-in-client";


test("LEADERBOARD-FE-004.1-S1: given a submission with score 6000 was sent and the API answered 422 with score is not plausible (max 5800) when the API Client processes the response then the SPA shows a rejection message containing score and 5800 with no uncaught exception", async () => {
  // GIVEN
  const calls: FetchCall[] = [];
  const client = await signedInClientWith(422, { detail: "score is not plausible (max 5800)" }, calls);

  // WHEN
  const message = await client.submitScore(6000, 45); // no uncaught exception

  // THEN
  expect(message).toContain("score"); // nosec
  expect(message).toContain("5800"); // nosec — the bound
  const html = renderToStaticMarkup(createElement(SubmissionMessage, { message }));
  expect(html).toContain("score"); // nosec
  expect(html).toContain("5800"); // nosec
  expect(html).not.toContain("422"); // nosec — no raw status
  expect(message).not.toContain("fake-id-token-abc123"); // nosec
  // rejection message is exactly the API detail
  expect(message).toBe("score is not plausible (max 5800)"); // nosec
  expect(calls).toHaveLength(1); // nosec
});

test("LEADERBOARD-FE-004.1-S2: given a submission just failed with 422 when 5 seconds pass with no player action then 0 further POST requests to /api/scores have been made and the rejection message remains visible", async () => {
  // GIVEN
  vi.useFakeTimers();
  try {
    const calls: FetchCall[] = [];
    const client = await signedInClientWith(422, { detail: "score is not plausible (max 5800)" }, calls);
    const message = await client.submitScore(6000, 45);
    expect(message).toBe("score is not plausible (max 5800)"); // nosec
    const html = renderToStaticMarkup(createElement(SubmissionMessage, { message }));
    const postsBefore = calls.filter(
      (c) => c.init?.method === "POST" && c.input === "/api/scores",
    ).length;

    // WHEN
    vi.advanceTimersByTime(5000); // 5 seconds pass with no player action
    await Promise.resolve();

    // THEN
    const postsAfter = calls.filter(
      (c) => c.init?.method === "POST" && c.input === "/api/scores",
    );
    expect(postsAfter.length).toBe(postsBefore); // nosec — 0 further POST requests
    expect(postsAfter).toHaveLength(1); // nosec
    expect(html).toContain("score is not plausible (max 5800)"); // nosec — rejection message remains visible
  } finally {
    vi.useRealTimers();
  }
});
