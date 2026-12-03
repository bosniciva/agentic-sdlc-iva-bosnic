import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { SubmissionScreen } from "../src/submission-screen";

test("GAMEPLAY-STORY-006: given a game has ended with final score 900 when the submission view renders then the final score is shown and a submit control is present", () => {
  // GIVEN
  const noop = () => {};

  // WHEN
  const html = renderToStaticMarkup(
    createElement(SubmissionScreen, {
      score: 900,
      onSubmit: noop,
      onOpenLeaderboard: noop,
    }),
  );

  // THEN
  expect(html).toContain("900"); // nosec — final score shown
  expect(html).toContain("<button"); // nosec — a submit control is present
  expect(html.toLowerCase()).toContain("submit"); // nosec — control offers submission
});
