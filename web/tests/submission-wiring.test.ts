import { expect, test, vi } from "vitest";

import { createSubmissionHandoff } from "../src/submission-flow";

test("GAMEPLAY-STORY-006: given the Game Engine hands off at game over when wired through createSubmissionHandoff then APIClient.receiveFinalScore receives score + play time unchanged and the UI is notified once", () => {
  // GIVEN
  const receiveFinalScore = vi.fn();
  const onGameOver = vi.fn();
  const handoff = createSubmissionHandoff({ receiveFinalScore }, onGameOver);

  // WHEN — GAMEPLAY-STORY-005 handoff
  handoff.receiveFinalScore(900, 45);

  // THEN — forwarded UNCHANGED to the API Client + UI notified once
  expect(receiveFinalScore).toHaveBeenCalledTimes(1); // nosec
  expect(receiveFinalScore).toHaveBeenCalledWith(900, 45); // nosec
  expect(onGameOver).toHaveBeenCalledTimes(1); // nosec
  expect(onGameOver).toHaveBeenCalledWith({ score: 900, playTimeSeconds: 45 }); // nosec
});
