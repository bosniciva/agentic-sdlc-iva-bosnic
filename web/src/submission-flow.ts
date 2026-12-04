import {
  RE_SIGN_IN_PROMPT_MESSAGE,
  SCORE_SUBMITTED_MESSAGE,
  SUBMISSION_FAILED_MESSAGE,
  type APIClient,
} from "./api-client";
import type { HandoffTarget } from "./game-engine";
import type { SubmissionStatus, SubmissionView } from "./submission-screen";

/**
 * The slice of APIClient the submission flow needs. The real APIClient
 * satisfies it; tests can supply a fake. Reuses the existing sign-in +
 * submit + message mapping; nothing is duplicated.
 */
export type SubmissionClient = Pick<
  APIClient,
  "isSignedIn" | "signIn" | "submitScore"
>;

/** Immutable snapshot for rendering (see SubmissionScreen). */
export interface SubmissionSnapshot {
  /** Final score at game over (GAMEPLAY-STORY-005); submitted unchanged. */
  score: number;
  /** Play time in seconds, handed over at game over; not shown raw. */
  playTimeSeconds: number;
  status: SubmissionStatus;
  /** One user-facing message; never raw errors/tokens/status. */
  message: string | null;
  /** Submit control disabled (in-flight). */
  disabled: boolean;
  /** True after a successful submit; no double submission. */
  submitted: boolean;
  /** Current view. */
  view: SubmissionView;
}

/**
 * GAMEPLAY-STORY-006 submission state machine.
 *
 * - after game over, `score` + `playTimeSeconds` are submitted UNCHANGED
 * - a signed-out player gets the sign-in pop-up first (OQ-001), then submits once
 * - `activateSubmit` is a no-op while in flight and after a successful submit
 * - disabled only during flight; re-enabled on every outcome
 * - reuses `APIClient.signIn` + `APIClient.submitScore` (201/401/422/5xx/network
 *   mapping and token dropping) — no duplicated logic
 * - makes no network call except the ones APIClient performs
 */
export class SubmissionFlow {
  readonly #client: SubmissionClient;
  readonly #score: number;
  readonly #playTimeSeconds: number;

  #status: SubmissionStatus = "idle";
  #message: string | null = null;
  #inFlight = false;
  #submitted = false;
  #view: SubmissionView = "submission";

  constructor(client: SubmissionClient, score: number, playTimeSeconds: number) {
    this.#client = client;
    this.#score = score;
    this.#playTimeSeconds = playTimeSeconds;
  }

  /** Current immutable view state. */
  snapshot(): SubmissionSnapshot {
    return {
      score: this.#score,
      playTimeSeconds: this.#playTimeSeconds,
      status: this.#status,
      message: this.#message,
      disabled: this.#inFlight,
      submitted: this.#submitted,
      view: this.#view,
    };
  }

  /**
   * Activate the submit control. No-op while a submission is in flight
   * (GAMEPLAY-FE-006.3-S1) or after a successful submit (GAMEPLAY-FE-006.3-S2
   * + user no-double-submission rule): at most one POST per game over.
   */
  async activateSubmit(): Promise<void> {
    if (this.#inFlight || this.#submitted) {
      return;
    }
    this.#inFlight = true;
    this.#message = null;
    try {
      // OQ-001: signed-out players get the sign-in pop-up first; no POST yet.
      if (!this.#client.isSignedIn()) {
        this.#status = "signing-in";
        try {
          await this.#client.signIn();
        } catch {
          // pop-up cancelled/failed: no POST, prompt to sign in again
          this.#status = "re-sign-in";
          this.#message = RE_SIGN_IN_PROMPT_MESSAGE;
          return;
        }
      }
      this.#status = "submitting";
      // submit the final score + play time UNCHANGED, exactly once
      const message = await this.#client.submitScore(
        this.#score,
        this.#playTimeSeconds,
      );
      this.#applyOutcome(message);
    } catch {
      // never crash; generic message, no raw error or token
      this.#status = "failed";
      this.#message = SUBMISSION_FAILED_MESSAGE;
    } finally {
      this.#inFlight = false; // re-enabled on every outcome
    }
  }

  /** Open the leaderboard view (GAMEPLAY-FE-006.1-S1; LEADERBOARD-FE-002.2). */
  activateOpenLeaderboard(): void {
    this.#view = "leaderboard";
  }

  /**
   * GAMEPLAY-FE-006.1-S2: start a fresh game. Clears any confirmation /
   * message and resets submission state; the caller starts a new game
   * (fresh score 0, STARTING_LIVES=3; a fresh Scoring instance) and a new flow.
   */
  activateNewGame(): void {
    this.#status = "idle";
    this.#message = null;
    this.#inFlight = false;
    this.#submitted = false;
    this.#view = "submission";
  }

  #applyOutcome(message: string): void {
    this.#message = message;
    if (message === SCORE_SUBMITTED_MESSAGE) {
      // success: confirmation + no double submission; do not recompute rank
      this.#status = "success";
      this.#submitted = true;
    } else if (message === RE_SIGN_IN_PROMPT_MESSAGE) {
      this.#status = "re-sign-in"; // 401 handling reused; no auto retry
    } else if (message === SUBMISSION_FAILED_MESSAGE) {
      this.#status = "failed"; // network / 5xx generic; player-initiated retry
    } else {
      this.#status = "rejected"; // 422 rejection; no auto retry
    }
  }
}

/** Game-over payload handed over by the engine (GAMEPLAY-STORY-005). */
export interface GameOverPayload {
  score: number;
  playTimeSeconds: number;
}

/**
 * GAMEPLAY-STORY-006 wiring: build a `HandoffTarget` for `GameEngine` that
 * forwards score + play time UNCHANGED to `APIClient.receiveFinalScore`
 * (pending score; no network) AND notifies the UI exactly once.
 * Reuses existing pieces; no duplicated submission logic.
 */
export function createSubmissionHandoff(
  apiClient: { receiveFinalScore(score: number, playTimeSeconds: number): void },
  onGameOver: (payload: GameOverPayload) => void,
): HandoffTarget {
  return {
    receiveFinalScore(score: number, playTimeSeconds: number): void {
      apiClient.receiveFinalScore(score, playTimeSeconds);
      onGameOver({ score, playTimeSeconds });
    },
  };
}
