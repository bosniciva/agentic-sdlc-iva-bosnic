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
 */
export function LeaderboardScreen({
  client,
  leaderboardUrl,
}: {
  client: Pick<APIClient, "loadLeaderboard">;
  leaderboardUrl?: string;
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
  }, [client, leaderboardUrl]);
  return <LeaderboardView state={state} />;
}

/** Pure leaderboard rendering; no network access. */
export function LeaderboardView({
  state,
}: {
  state: LeaderboardViewState;
}): ReactElement {
  if (state.status === "error") {
    return (
      <section className="leaderboard" aria-label={LEADERBOARD_HEADING}>
        <h2>{LEADERBOARD_HEADING}</h2>
        <p className="leaderboard-error" role="alert">
          {state.message}
        </p>
      </section>
    );
  }
  if (state.status === "loading") {
    return (
      <section className="leaderboard" aria-label={LEADERBOARD_HEADING}>
        <h2>{LEADERBOARD_HEADING}</h2>
        <p className="leaderboard-loading">{LEADERBOARD_LOADING_MESSAGE}</p>
      </section>
    );
  }
  return (
    <section className="leaderboard" aria-label={LEADERBOARD_HEADING}>
      <h2>{LEADERBOARD_HEADING}</h2>
      {state.entries.length === 0 ? (
        <p className="leaderboard-empty">{LEADERBOARD_EMPTY_MESSAGE}</p>
      ) : (
        <ol className="leaderboard-list">
          {state.entries.map((entry) => (
            <li key={entry.rank} className="leaderboard-row">
              {`${entry.rank}. ${entry.display_name} — ${entry.score} — ${entry.play_time_seconds}s`}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
