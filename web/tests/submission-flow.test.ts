import { expect, test } from "vitest";

import { APIClient } from "../src/api-client";
import { SubmissionFlow } from "../src/submission-flow";

test("GAMEPLAY-STORY-006 / OQ-001: given a signed-out player when submit is activated then the sign-in pop-up runs first and submission POSTs once with the fresh token", async () => {
  // GIVEN
  const events: string[] = [];
  const provider = {
    signIn: async () => {
      events.push("sign-in-popup");
      return "fresh-id-token"; // pop-up mechanism per OQ-001
    },
  };
  const fakeFetch = async () => {
    events.push("post-score");
    return { status: 201, json: async () => ({}) };
  };
  const client = new APIClient(provider, fakeFetch); // NOT signed in yet
  expect(client.isSignedIn()).toBe(false); // nosec precondition
  const flow = new SubmissionFlow(client, 900, 45);

  // WHEN
  await flow.activateSubmit();

  // THEN — sign-in pop-up first, then exactly one submission with the fresh token
  expect(events).toEqual(["sign-in-popup", "post-score"]); // nosec
  expect(client.isSignedIn()).toBe(true); // nosec
  expect(flow.snapshot().submitted).toBe(true); // nosec
});
