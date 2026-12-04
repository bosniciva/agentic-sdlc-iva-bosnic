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
  onLeaderboardReload,
  onAuthChange,
}: {
  client: Pick<APIClient, "loadLeaderboard" | "isSignedIn" | "signIn" | "submitScore">;
  score: number;
  playTimeSeconds: number;
  onNewGame: () => void;
  leaderboardUrl?: string;
  /** GAMEPLAY-FE-008.2-S1: called once after a successful (201) submit to reload the single leaderboard. */
  onLeaderboardReload?: () => void;
  /** Called after submit/sign-in changes auth state (re-render session UI). */
  onAuthChange?: () => void;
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
        void flow.activateSubmit().then(() => {
          bump();
          onAuthChange?.();
          // GAMEPLAY-FE-008.2-S1: reload the ONE leaderboard exactly once after 201
          if (flow.snapshot().submitted) onLeaderboardReload?.();
        });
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
