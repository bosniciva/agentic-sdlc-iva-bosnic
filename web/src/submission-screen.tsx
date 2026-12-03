import type { ReactElement } from "react";

import type { APIClient } from "./api-client";
import { SubmissionMessage } from "./submission-message";

/** Which view the submission area is showing. */
export type SubmissionView = "submission" | "leaderboard";

/** Lifecycle of a score submission (GAMEPLAY-STORY-006). */
export type SubmissionStatus =
  | "idle"
  | "signing-in"
  | "submitting"
  | "success"
  | "rejected"
  | "failed"
  | "re-sign-in";

/** Label on the control that opens the score submission. */
export const SUBMIT_CONTROL_LABEL = "Submit score";
/** Label on the control that opens the leaderboard view (LEADERBOARD-FE-002.2). */
export const LEADERBOARD_CONTROL_LABEL = "Leaderboard";
/** Label on the control that starts a fresh game (GAMEPLAY-FE-006.1-S2). */
export const NEW_GAME_CONTROL_LABEL = "New game";

/** Props for the pure submission view; all state lives in the caller. */
export interface SubmissionScreenProps {
  /** Final score handed over at game over (GAMEPLAY-STORY-005); shown + submitted. */
  score: number;
  /** Submission lifecycle status. */
  status?: SubmissionStatus;
  /** One user-facing message, rendered via SubmissionMessage; never raw errors/tokens. */
  message?: string | null;
  /** Submit control disabled (in-flight or after successful submit); never blocks double-check in caller. */
  disabled?: boolean;
  /** True after a successful submit; no further POST is triggered. */
  submitted?: boolean;
  /** Which view is shown. */
  view?: SubmissionView;
  /** Activate submission. */
  onSubmit: () => void;
  /** Open the leaderboard view. */
  onOpenLeaderboard?: () => void;
  /** Start a fresh game; clears confirmation. */
  onNewGame?: () => void;
  /** Client used by the leaderboard view; loadLeaderboard needs no token. */
  client?: Pick<APIClient, "loadLeaderboard">;
  /** Optional leaderboard URL override. */
  leaderboardUrl?: string;
}

/**
 * GAMEPLAY-STORY-006 submission result view. Pure: no network, no token
 * rendering, no rank computation. Reuses SubmissionMessage and the
 * LEADERBOARD-FE-002 leaderboard view.
 */
export function SubmissionScreen(props: SubmissionScreenProps): ReactElement {
  const {
    score,
    status = "idle",
    message = null,
    disabled = false,
    submitted = false,
    onSubmit,
    onOpenLeaderboard,
    onNewGame,
  } = props;

  // GAMEPLAY-STORY-008 / GAMEPLAY-FE-008.1-S4: exactly ONE leaderboard
  // instance lives in the app; the "Leaderboard" control does NOT render a
  // second one. It scrolls the single section into view instead.
  const openLeaderboard = () => {
    onOpenLeaderboard?.();
    scrollToLeaderboard();
  };

  return (
    <section className="submission" aria-label="Score submission">
      <p className="final-score">{`Final score: ${score}`}</p>
      <button
        type="button"
        className="submit-score"
        disabled={disabled}
        onClick={onSubmit}
      >
        {SUBMIT_CONTROL_LABEL}
      </button>
      {message ? <SubmissionMessage message={message} /> : null}
      {status === "success" && submitted ? (
        <p className="submission-confirmation">
          {`Submitted score: ${score}`}
        </p>
      ) : null}
      {onOpenLeaderboard ? (
        <button
          type="button"
          className="open-leaderboard"
          onClick={openLeaderboard}
        >
          {LEADERBOARD_CONTROL_LABEL}
        </button>
      ) : null}
      {onNewGame ? (
        <button type="button" className="new-game-btn" onClick={onNewGame}>
          {NEW_GAME_CONTROL_LABEL}
        </button>
      ) : null}
    </section>
  );
}

/** Scroll the single leaderboard section into view (GAMEPLAY-FE-008.1-S4). */
function scrollToLeaderboard(): void {
  const doc = (
    globalThis as {
      document?: {
        querySelector?: (sel: string) => { scrollIntoView?: () => void } | null;
      };
    }
  ).document;
  doc?.querySelector?.(".leaderboard-panel")?.scrollIntoView?.();
}
