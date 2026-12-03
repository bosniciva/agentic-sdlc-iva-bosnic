import type { SignInProvider } from "./api-client";

/**
 * Google Identity Services script that must be loaded for a real pop-up
 * Google Sign-In (OQ-001). NOT bundled; see GoogleSignInProvider.
 */
export const GOOGLE_IDENTITY_SCRIPT_URL = "https://accounts.google.com/gsi/client";

/**
 * Environment variable carrying the Google OAuth client ID. NO secret is
 * hardcoded; the client ID is supplied at build time (not committed).
 */
export const GOOGLE_CLIENT_ID_ENV = "VITE_GOOGLE_CLIENT_ID";

/** Raised when real Google Sign-In cannot run; never returns a fake token. */
export class GoogleSignInNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleSignInNotConfiguredError";
  }
}

/**
 * Real-Google `SignInProvider` seam (OQ-001 pop-up; LEADERBOARD-FE-001.1).
 *
 * This deliberately does NOT fabricate an ID token. A working sign-in needs
 * infrastructure that does not exist in this repo yet (see report):
 *  - a real Google OAuth client ID (env `VITE_GOOGLE_CLIENT_ID`, not a secret,
 *    not committed) registered for `http://localhost:8080`;
 *  - loading the Google Identity Services script `${GOOGLE_IDENTITY_SCRIPT_URL}`;
 *  - a Google ID-token pop-up flow (google.accounts.id / oauth2 token client)
 *    returning a signed ID token accepted by the API's auth verification.
 *
 * Until that is provided, `signIn()` rejects honestly; the app shows the
 * re-sign-in prompt and makes no POST. Tests use fake `SignInProvider`s.
 */
export class GoogleSignInProvider implements SignInProvider {
  readonly clientId: string;

  constructor(clientId: string) {
    this.clientId = clientId;
  }

  signIn(): Promise<string> {
    if (!this.clientId) {
      return Promise.reject(
        new GoogleSignInNotConfiguredError(
          `Google Sign-In not configured: missing client ID (${GOOGLE_CLIENT_ID_ENV}); ` +
            `load ${GOOGLE_IDENTITY_SCRIPT_URL} and provide a real Google OAuth client ID.`,
        ),
      );
    }
    return Promise.reject(
      new GoogleSignInNotConfiguredError(
        `Real Google Sign-In pop-up not wired: load ${GOOGLE_IDENTITY_SCRIPT_URL} ` +
          `and complete a Google ID-token flow; no token returned.`,
      ),
    );
  }
}
