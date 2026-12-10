import { expect, test, vi } from "vitest";

import { APIClient, SCORE_SUBMITTED_MESSAGE } from "../src/api-client";
import { handleGameOver, type PersonalBestStorage } from "../src/personal-best";
import { SubmissionFlow } from "../src/submission-flow";

/** Fake storage whose `setItem` always throws; `getItem` reads fine. */
function throwingSetItemStorage(): PersonalBestStorage {
  return {
    getItem(_key: string): string | null {
      return "500";
    },
    setItem(_key: string, _value: string): void {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    },
  };
}

test("GAMEPLAY-FE-012.3-S3: given fake storage whose setItem always throws and a fake APIClient.submitScore spy, a game ends with finalScore 2000 and the player is signed in when the game-over handler runs and the submit control is activated then APIClient.submitScore is called exactly once with the final score 2000 and the storage error does not prevent or delay the POST", async () => {
  // GIVEN
  const storage = throwingSetItemStorage();
  const apiClient = new APIClient({ signIn: async () => "fake-id-token" });
  await apiClient.signIn(); // player is signed in
  const submitScoreSpy = vi
    .spyOn(apiClient, "submitScore")
    .mockResolvedValue(SCORE_SUBMITTED_MESSAGE);
  let bestScore = 500;
  const finalScore = 2000;
  const playTimeSeconds = 60;

  // WHEN — game-over handler runs (storage error inside must not propagate)…
  bestScore = handleGameOver(storage, bestScore, finalScore);
  // …and the submit control is activated
  const flow = new SubmissionFlow(apiClient, finalScore, playTimeSeconds);
  await flow.activateSubmit();

  // THEN
  expect(submitScoreSpy).toHaveBeenCalledTimes(1); // nosec — called exactly once
  expect(submitScoreSpy.mock.calls[0]?.[0]).toBe(2000); // nosec — final score
  expect(submitScoreSpy.mock.calls[0]?.[1]).toBe(playTimeSeconds); // nosec
  // storage error neither prevented nor delayed the POST; bestScore untouched
  expect(bestScore).toBe(500); // nosec
});
