/**
 * Abstraction over the Google Sign-In mechanism (OQ-001: pop-up decided,
 * but the concrete Google adapter is not built yet). Implementations
 * complete sign-in and return the raw ID token for the current session.
 */
export interface SignInProvider {
  /** Runs the sign-in flow and resolves with the ID token. */
  signIn(): Promise<string>;
}

/**
 * Talks to the Game API. Holds the ID token in memory for the current
 * session only; never writes it to localStorage, sessionStorage, cookies,
 * or the DOM.
 */
export class APIClient {
  #idToken: string | null = null;
  #signInProvider: SignInProvider;

  constructor(signInProvider: SignInProvider) {
    this.#signInProvider = signInProvider;
  }

  /** Completes sign-in via the provider and keeps the token in memory. */
  async signIn(): Promise<void> {
    this.#idToken = await this.#signInProvider.signIn();
  }

  /** True when a sign-in token is held for the current session. */
  isSignedIn(): boolean {
    return this.#idToken !== null;
  }
}
