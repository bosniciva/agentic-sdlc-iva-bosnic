/**
 * Abstraction over the Google Sign-In mechanism (OQ-001: pop-up decided,
 * but the concrete Google adapter is not built yet). Implementations
 * complete sign-in and return the raw ID token for the current session.
 */
export interface SignInProvider {
  /** Runs the sign-in flow and resolves with the ID token. */
  signIn(): Promise<string>;
  /**
   * GAMEPLAY-STORY-008-S4 / GAMEPLAY-FE-008.3-S3: called on sign-out.
   * GoogleSignInProvider calls `google.accounts.id.disableAutoSelect()`;
   * a fake may spy. Makes no network call; does not change game state.
   */
  disableAutoSelect?(): void;
}

/** One ranked leaderboard entry (LEADERBOARD-STORY-002 Decisions rule 3). */
export interface LeaderboardEntry {
  rank: number;
  display_name: string;
  score: number;
  play_time_seconds: number;
}

/**
 * Single API base URL for every browser→API call (issue #13). Same-origin
 * `/api`; Caddy (web/Caddyfile) proxies `/api/*` to `api:8000`, stripping
 * `/api`, so browser code never calls the api service directly and
 * no CORS is needed. Injected the same way in tests as in production.
 */
export const API_BASE_URL = "/api";

/** Public GET leaderboard route; no ID token is sent (LEADERBOARD-FE-002.1). */
export const LEADERBOARD_URL = `${API_BASE_URL}/leaderboard`;

/** Re-sign-in prompt shown on 401 (LEADERBOARD-FE-001.2-S2 / FE-003.1-S1). */
export const RE_SIGN_IN_PROMPT_MESSAGE = "Please sign in to submit your score";

/** Confirmation shown after a 201 (LEADERBOARD-FE-001.2-S1 / GAMEPLAY-FE-006.1-S1). */
export const SCORE_SUBMITTED_MESSAGE = "Score submitted!";

/**
 * Generic failure for network errors and 5xx (GAMEPLAY-STORY-006 Decision 2).
 * No raw status, error, or token value is ever included.
 */
export const SUBMISSION_FAILED_MESSAGE = "submission failed, try again";

/** Minimal fetch shape, so a fake can be injected in tests. */
export type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<{ status: number; json: () => Promise<unknown> }>;

/**
 * Talks to the Game API. Holds the ID token in memory for the current
 * session only; never writes it to localStorage, sessionStorage, cookies,
 * or the DOM.
 */
export class APIClient {
  #idToken: string | null = null;
  #displayName: string | null = null;
  #signInProvider: SignInProvider;
  #fetch: FetchLike;
  /** Same-origin API base; every request path is derived from it. */
  #apiBaseUrl: string;
  /**
   * Holds the final score and play time received from the engine at game
   * over (GAMEPLAY-STORY-005 Decisions rule 3).  Stored in memory only;
   * the actual POST is GAMEPLAY-STORY-006.
   */
  #pendingScore: { score: number; playTimeSeconds: number } | null = null;

  constructor(
    signInProvider: SignInProvider,
    fetchImpl?: FetchLike,
    apiBaseUrl: string = API_BASE_URL,
  ) {
    this.#signInProvider = signInProvider;
    // Default to native fetch BOUND to the global: called later as
    // `this.#fetch(...)`, an unbound native would receive `this = APIClient`
    // and the browser throws `TypeError ... [Illegal invocation]` (issue #13).
    // An injected `fetchImpl` is used as-is (fakes/arrows need no binding).
    this.#fetch = fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.#apiBaseUrl = apiBaseUrl;
  }

  /** Completes sign-in via the provider and keeps the token in memory. */
  async signIn(): Promise<void> {
    this.#idToken = await this.#signInProvider.signIn();
    this.#displayName = readDisplayName(this.#idToken);
  }

  /** True when a sign-in token is held for the current session. */
  isSignedIn(): boolean {
    return this.#idToken !== null;
  }

  /**
   * GAMEPLAY-STORY-008-S4 / GAMEPLAY-FE-008.3-S3: drop the in-memory token
   * (isSignedIn() -> false) and call `google.accounts.id.disableAutoSelect()`
   * via the sign-in provider. No network call; no game-state change; no score
   * submission. Existing 401 token-dropping behaviour is unchanged.
   */
  signOut(): void {
    this.#idToken = null;
    this.#displayName = null;
    this.#signInProvider.disableAutoSelect?.();
  }

  /**
   * The player's display name: the `name` claim of the ID token
   * (GAMEPLAY-STORY-008-S4), or null when signed out / unavailable.
   */
  playerName(): string | null {
    return this.#displayName;
  }

  /**
   * Receives the final score and play time from the Game Engine at game
   * over (HandoffTarget interface, GAMEPLAY-STORY-005 Decisions rule 3).
   * Stores them in memory for a later POST; makes 0 network calls.
   * The actual submission is GAMEPLAY-STORY-006.
   */
  receiveFinalScore(score: number, playTimeSeconds: number): void {
    this.#pendingScore = { score, playTimeSeconds };
  }

  /** The pending final score, or null if not yet received. */
  pendingScore(): { score: number; playTimeSeconds: number } | null {
    return this.#pendingScore;
  }

  /**
   * Fetches the ranked leaderboard (LEADERBOARD-FE-002.1-S1). Public: no
   * ID token is sent and no sign-in flow is triggered. Resolves with the
   * ranked entries; rejects on network failure or non-200 status.
   */
  async loadLeaderboard(url: string = LEADERBOARD_URL): Promise<LeaderboardEntry[]> {
    const response = await this.#fetch(url, { method: "GET" });
    if (response.status !== 200) {
      throw new Error(`Could not load leaderboard (status ${response.status})`);
    }
    return (await response.json()) as LeaderboardEntry[];
  }

  /**
   * Submits the final score and play time; returns a user-facing message.
   * Never returns raw status codes, stack traces, or token values.
   */
  async submitScore(
    score: number,
    playTimeSeconds: number,
  ): Promise<string> {
    let response: Awaited<ReturnType<FetchLike>>;
    try {
      response = await this.#fetch(`${this.#apiBaseUrl}/scores`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.#idToken}`,
        },
        body: JSON.stringify({ score, play_time_seconds: playTimeSeconds }),
      });
    } catch {
      // Network failure: no response at all. One generic message
      // (GAMEPLAY-STORY-006 Decision 2); never surface raw error/token.
      return SUBMISSION_FAILED_MESSAGE;
    }
    if (response.status === 201) {
      return SCORE_SUBMITTED_MESSAGE;
    }
    if (response.status === 401) {
      // LEADERBOARD-FE-003.1: discard the in-memory token; no automatic
      // retry — the player chooses to sign in again and resubmit.
      // (Unchanged 401 behaviour; NOT a full sign-out, no disableAutoSelect.)
      this.#idToken = null;
      this.#displayName = null;
      return RE_SIGN_IN_PROMPT_MESSAGE;
    }
    if (response.status === 422) {
      const body = (await response.json()) as { detail?: unknown };
      // Only the plausibility rejection carries a user-facing string detail;
      // a schema error carries a list of objects that must never be shown.
      return typeof body.detail === "string"
        ? body.detail
        : "Your score was rejected.";
    }
    // Other outcomes are specified by FE-001.2-S4; not implemented yet.
    throw new Error(`Unexpected response status: ${response.status}`);
  }
}

/**
 * Extract the `name` claim from a JWT ID token (base64url payload).
 * Returns null for non-JWT tokens or when no `name` claim is present.
 */
export function readDisplayName(idToken: string | null): string | null {
  if (!idToken) return null;
  const parts = idToken.split(".");
  if (parts.length < 2) return null;
  try {
    const payloadJson = base64UrlDecode(parts[1]);
    const claims = JSON.parse(payloadJson) as { name?: unknown };
    return typeof claims.name === "string" && claims.name.length > 0
      ? claims.name
      : null;
  } catch {
    return null;
  }
}

/** Decode a base64url segment to a UTF-8 string (browser + Node). */
function base64UrlDecode(segment: string): string {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  if (typeof globalThis.atob === "function") {
    const binary = globalThis.atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }
  // Node fallback (no atob)
  const buf = (globalThis as { Buffer?: { from(s: string, e: string): { toString(e: string): string } } }).Buffer;
  return buf ? buf.from(padded, "base64").toString("utf-8") : "";
}
