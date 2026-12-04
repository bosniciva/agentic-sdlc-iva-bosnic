import type { LeaderboardEntry } from "../../src/api-client";

/**
 * Shared leaderboard test fixtures. LEADERBOARD-BE-002.1 3-entry payload
 * (ranked order as returned by the API).
 */

/** Alice/Bob/Carol ranked 1/2/3, scores 1200/900/500 (LEADERBOARD-FE-002.2-S1). */
export const LEADERBOARD_THREE_ENTRIES: LeaderboardEntry[] = [
  { rank: 1, display_name: "Alice", score: 1200, play_time_seconds: 40 },
  { rank: 2, display_name: "Bob", score: 900, play_time_seconds: 50 },
  { rank: 3, display_name: "Carol", score: 500, play_time_seconds: 30 },
];

/** STORY-002: db has 900/500/1200; API returns ranked Carol/Alice/Bob (LEADERBOARD-STORY-002-S1). */
export const LEADERBOARD_STORY_002_PAYLOAD: LeaderboardEntry[] = [
  { rank: 1, display_name: "Carol", score: 1200, play_time_seconds: 30 },
  { rank: 2, display_name: "Alice", score: 900, play_time_seconds: 40 },
  { rank: 3, display_name: "Bob", score: 500, play_time_seconds: 50 },
];
