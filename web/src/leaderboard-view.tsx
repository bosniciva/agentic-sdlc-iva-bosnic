import { useEffect, useState } from "react";
import type { ReactElement } from "react";

import type { APIClient, LeaderboardEntry } from "./api-client";

/** Heading shown above the ranked list. */
export const LEADERBOARD_HEADING = "Leaderboard";
/** Shown when the API is unreachable; mentions "leaderboard" (FE-002.2-S2). */
export const LEADERBOARD_UNAVAILABLE_MESSAGE = "Could not load leaderboard";
/** Shown when the API returns an empty list. */
export const LEADERBOARD_EMPTY_MESSAGE = "No scores yet";
/** Shown while the leaderboard is being fetched. */
export const LEADERBOARD_LOADING_MESSAGE = "Loading leaderboard…";
/** Column header cells, in order (GAMEPLAY-FE-008.1-S1). */
export const LEADERBOARD_COLUMNS = ["Rank", "Player", "Score", "Time"] as const;

/** Rendering state of the leaderboard view. */
export type LeaderboardViewState =
  | { status: "loading" }
  | { status: "ready"; entries: LeaderboardEntry[] }
  | { status: "error"; message: string };

/**
 * Resolves `APIClient.loadLeaderboard()` into a view state; a network
 * failure (or any rejection) becomes an error state, never an uncaught
 * exception, and no token or sign-in prompt is involved (LEADERBOARD-FE-002.2-S2).
 */
export async function loadLeaderboardViewState(
  client: { loadLeaderboard(): Promise<LeaderboardEntry[]> },
): Promise<LeaderboardViewState> {
  try {
    return { status: "ready", entries: await client.loadLeaderboard() };
  } catch {
    return { status: "error", message: LEADERBOARD_UNAVAILABLE_MESSAGE };
  }
}

/**
 * Screen wiring for the SPA (LEADERBOARD-FE-002.2): fetches on mount and
 * renders the pure view. In the bundled app `leaderboardUrl` points at the
 * same-origin `/api/leaderboard` route proxied to the API.
 *
 * GAMEPLAY-STORY-008: exactly ONE `<section class="leaderboard-panel">`
 * instance exists in the app. `reloadKey` changes re-fetch
 * (GAMEPLAY-FE-008.2: reload after a 201 submit and on "New game").
 */
export function LeaderboardScreen({
  client,
  leaderboardUrl,
  reloadKey = 0,
}: {
  client: Pick<APIClient, "loadLeaderboard">;
  leaderboardUrl?: string;
  /** Bump to re-fetch; no extra instance is ever rendered. */
  reloadKey?: number;
}): ReactElement {
  const [state, setState] = useState<LeaderboardViewState>({ status: "loading" });
  useEffect(() => {
    let active = true;
    const loader = { loadLeaderboard: () => client.loadLeaderboard(leaderboardUrl) };
    void loadLeaderboardViewState(loader).then((next) => {
      if (active) {
        setState(next);
      }
    });
    return () => {
      active = false;
    };
  }, [client, leaderboardUrl, reloadKey]);
  return <LeaderboardView state={state} />;
}

/**
 * Pure leaderboard rendering; no network access. ONE section + ONE table:
 * `<thead>` cells Rank/Player/Score/Time; `<tbody>` rows keyed by rank;
 * NO `<ol>`, NO double numbering. Empty/error states are a single tbody
 * row; the thead always renders. (GAMEPLAY-FE-008.1, GAMEPLAY-STORY-008.)
 */
export function LeaderboardView({
  state,
}: {
  state: LeaderboardViewState;
}): ReactElement {
  return (
    <section className="leaderboard-panel" aria-label={LEADERBOARD_HEADING}>
      <h2>{LEADERBOARD_HEADING}</h2>
      <table className="leaderboard-table">
        <thead>
          <tr>
            {LEADERBOARD_COLUMNS.map((label) => (
              <th key={label} scope="col">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {renderRows(state)}
        </tbody>
      </table>
    </section>
  );
}

function renderRows(state: LeaderboardViewState): ReactElement[] {
  const colSpan = LEADERBOARD_COLUMNS.length;
  if (state.status === "loading") {
    return [
      <tr key="__loading" className="leaderboard-loading-row">
        <td colSpan={colSpan} className="leaderboard-loading">{LEADERBOARD_LOADING_MESSAGE}</td>
      </tr>,
    ];
  }
  if (state.status === "error") {
    return [
      <tr key="__error" className="leaderboard-error-row">
        <td colSpan={colSpan} className="leaderboard-error" role="alert">{state.message}</td>
      </tr>,
    ];
  }
  if (state.entries.length === 0) {
    return [
      <tr key="__empty" className="leaderboard-empty-row">
        <td colSpan={colSpan} className="leaderboard-empty">{LEADERBOARD_EMPTY_MESSAGE}</td>
      </tr>,
    ];
  }
  // keyed by rank; NO numbering prefix (no `1. 1.` double numbering)
  return state.entries.map((entry) => (
    <tr key={entry.rank} className="leaderboard-row">
      <td className="leaderboard-rank">{entry.rank}</td>
      <td className="leaderboard-player">{entry.display_name}</td>
      <td className="leaderboard-score">{entry.score}</td>
      <td className="leaderboard-time">{`${entry.play_time_seconds}s`}</td>
    </tr>
  ));
}
