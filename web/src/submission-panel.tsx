import { useReducer, useRef } from "react";
import type { ReactElement } from "react";

import type { APIClient } from "./api-client";
import { SubmissionFlow } from "./submission-flow";
import { SubmissionScreen } from "./submission-screen";

/**
 * GAMEPLAY-STORY-006 React wiring around the pure SubmissionFlow +
 * SubmissionScreen. Owns no network logic; reuses APIClient (sign-in +
 * submitScore) and the LEADERBOARD-FE-002 leaderboard view. Re-renders on
 * every flow change. `onNewGame` starts a fresh game (caller resets engine).
 */
export function SubmissionPanel({
  client,
  score,
  playTimeSeconds,
  onNewGame,
  leaderboardUrl,
}: {
  client: Pick<APIClient, "loadLeaderboard" | "isSignedIn" | "signIn" | "submitScore">;
  score: number;
  playTimeSeconds: number;
  onNewGame: () => void;
  leaderboardUrl?: string;
}): ReactElement {
  const flowRef = useRef<SubmissionFlow | null>(null);
  if (flowRef.current === null) {
    flowRef.current = new SubmissionFlow(client, score, playTimeSeconds);
  }
  const flow = flowRef.current;
  const [, bump] = useReducer((n: number) => n + 1, 0);

  return (
    <SubmissionScreen
      {...flow.snapshot()}
      onSubmit={() => {
        void flow.activateSubmit().then(() => bump());
      }}
      onOpenLeaderboard={() => {
        flow.activateOpenLeaderboard();
        bump();
      }}
      onNewGame={onNewGame}
      client={client}
      leaderboardUrl={leaderboardUrl}
    />
  );
}
