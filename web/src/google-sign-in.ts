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


/** GIS `CredentialResponse`. `credential` is the base64 JWT ID token (not an access token). */
export interface GoogleCredentialResponse {
  credential?: string;
  select_by?: string;
  clientId?: string;
  state?: string;
  /** Signals user cancelled / dismissed / skipped (tolerated; rejects). */
  cancelled?: boolean;
  dismissed?: boolean;
  skipped?: boolean;
}

/** GIS `GsiButtonConfiguration` (subset; no @types, no new dependency). */
export interface GsiButtonConfiguration {
  type?: string;
  theme?: string;
  size?: string;
  text?: string;
  shape?: string;
  logo_alignment?: string;
  width?: number;
  locale?: string;
  click_listener?: () => void;
  state?: string;
}

/** GIS `IdConfiguration` (subset). `ux_mode:"popup"` per OQ-001; callback-only with JS API. */
export interface GoogleIdConfiguration {
  client_id: string;
  callback: (response: GoogleCredentialResponse) => void;
  ux_mode?: "popup" | "redirect";
  auto_select?: boolean;
  cancel_on_tap_outside?: boolean;
  nonce?: string;
  context?: string;
  itp_support?: boolean;
  use_fedcm_for_prompt?: boolean;
}

/** `google.accounts.id`. */
export interface GoogleAccountsId {
  initialize(config: GoogleIdConfiguration): void;
  renderButton(parent: HTMLElement, options: GsiButtonConfiguration): void;
  prompt(listener?: (notification: unknown) => void): void;
  cancel(): void;
  /**
   * GAMEPLAY-STORY-008-S4 / GAMEPLAY-FE-008.3-S3: disable One Tap auto-select
   * on sign-out. Real Google Identity Services exposes this; optional here so
   * fakes may omit it. No network call in our wrapper.
   */
  disableAutoSelect?(): void;
}

/** `google.accounts`. */
export interface GoogleAccounts {
  id: GoogleAccountsId;
}

/** Window-ish shape so a fake `window.google.accounts` can be injected in tests. */
export interface GoogleSignInWindow {
  google?: { accounts?: GoogleAccounts };
  document?: Document;
}

/** Module-level singleton promise: inject the GIS script at most once. */
let gisScriptPromise: Promise<void> | null = null;

function currentWindow(win?: GoogleSignInWindow): GoogleSignInWindow {
  if (win) return win;
  const g = globalThis as { window?: GoogleSignInWindow } & GoogleSignInWindow;
  return g.window ?? g;
}

function currentDocument(win: GoogleSignInWindow): Document | undefined {
  return win.document ?? (globalThis as { document?: Document }).document;
}

/**
 * Loads Google Identity Services `https://accounts.google.com/gsi/client`
 * ONCE (idempotent): if `google.accounts.id` is already present, resolves
 * immediately; if a script tag already exists / injection is in flight,
 * reuses it; resolves on `load`, rejects on `error`. Injects no secret.
 * (GAMEPLAY-STORY-006 / OQ-001 pop-up.)
 */
export function loadGoogleIdentityScript(
  win?: GoogleSignInWindow,
): Promise<void> {
  const target = currentWindow(win);
  if (target.google?.accounts?.id) {
    return Promise.resolve();
  }
  if (gisScriptPromise) {
    return gisScriptPromise;
  }
  const doc = currentDocument(target);
  if (!doc) {
    return Promise.reject(
      new GoogleSignInNotConfiguredError(
        "Google Sign-In cannot load: no DOM document available",
      ),
    );
  }
  gisScriptPromise = new Promise<void>((resolve, reject) => {
    let script = doc.querySelector<HTMLScriptElement>(
      `script[src="${GOOGLE_IDENTITY_SCRIPT_URL}"]`,
    );
    if (!script) {
      script = doc.createElement("script");
      script.src = GOOGLE_IDENTITY_SCRIPT_URL;
      script.async = true;
      (doc.head ?? doc.body).appendChild(script);
    }
    script.addEventListener("load", () => resolve());
    script.addEventListener("error", () => {
      gisScriptPromise = null; // allow retry
      reject(
        new GoogleSignInNotConfiguredError(
          `Failed to load Google Identity Services script ${GOOGLE_IDENTITY_SCRIPT_URL}`,
        ),
      );
    });
    // already-injected + already-loaded
    if (target.google?.accounts?.id) resolve();
  });
  return gisScriptPromise;
}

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
 * Uses Google Identity Services `google.accounts.id`:
 *  - loads `${GOOGLE_IDENTITY_SCRIPT_URL}` ONCE (no bundled SDK, no new dep);
 *  - `initialize({ client_id, callback, ux_mode: "popup" })` exactly once;
 *  - `renderButton(...)` renders Google's own button; its pop-up (NOT a
 *    redirect, NOT the oauth2 access-token client) opens on a user gesture;
 *  - resolves with `CredentialResponse.credential` = base64 JWT ID token
 *    (iss `https://accounts.google.com`, aud = client ID, RS256, expiry,
 *    `sub`), NEVER an OAuth access token; no token or client secret is logged
 *    or put in any message.
 *
 * `signIn()` rejects with a clear `GoogleSignInNotConfiguredError` if: the
 * client ID is empty; the GIS script fails to load; `google.accounts.id`
 * isn't available; renderButton throws; or the pop-up is cancelled / no
 * credential is returned. `SubmissionFlow` then shows
 * "Please sign in to submit your score" and makes no POST.
 *
 * NOT fabricated. NOT a secret. Client ID from env `VITE_GOOGLE_CLIENT_ID`.
 * Real-GIS note: Google documents no way to programmatically open the
 * renderButton pop-up nor to receive a renderButton cancel signal, so the
 * rendered Google button is the actual click target and a bare pop-up cancel
 * (no callback) cannot always be auto-detected; see README/limitations.
 * Tests inject a FAKE `window.google.accounts`; no real Google in tests.
 */
export class GoogleSignInProvider implements SignInProvider {
  readonly clientId: string;
  /** Injectable window-ish for tests; defaults to globalThis/window. */
  readonly #win?: GoogleSignInWindow;

  constructor(clientId: string, win?: GoogleSignInWindow) {
    this.clientId = clientId;
    this.#win = win;
  }

  /**
   * GAMEPLAY-STORY-008-S4 / GAMEPLAY-FE-008.3-S3 + OQ-008-001:
   * call `google.accounts.id.disableAutoSelect()` on the (injectable) window.
   * No-op when Google Identity Services is not present. No network call.
   */
  disableAutoSelect(): void {
    currentWindow(this.#win).google?.accounts?.id?.disableAutoSelect?.();
  }

  async signIn(): Promise<string> {
    if (!this.clientId) {
      throw new GoogleSignInNotConfiguredError(
        `Google Sign-In not configured: missing client ID (${GOOGLE_CLIENT_ID_ENV}); ` +
          `load ${GOOGLE_IDENTITY_SCRIPT_URL} and provide a real Google OAuth client ID.`,
      );
    }

    const win = currentWindow(this.#win);
    await loadGoogleIdentityScript(win); // GIS script once; rejects on load failure
    const id = win.google?.accounts?.id;
    if (!id) {
      throw new GoogleSignInNotConfiguredError(
        `Google Identity Services not available after loading ${GOOGLE_IDENTITY_SCRIPT_URL}`,
      );
    }
    const doc = currentDocument(win);
    if (!doc) {
      throw new GoogleSignInNotConfiguredError(
        "Google Sign-In cannot open a pop-up: no DOM document available",
      );
    }

    return await new Promise<string>((resolve, reject) => {
      let renderedContainer: HTMLElement | null = null;
      const cleanup = () => {
        try {
          renderedContainer?.remove();
        } catch {
          /* ignore */
        }
        renderedContainer = null;
      };

      // pending callback slot; `initialize` is called exactly once (GIS contract)
      this.#pendingCallback = (response) => {
        // user closed/cancelled the pop-up, or Google returned no credential
        if (isCancellation(response)) {
          cleanup();
          reject(
            new GoogleSignInNotConfiguredError(
              "Google Sign-In was cancelled or no ID token was returned",
            ),
          );
          return;
        }
        const credential = response?.credential ?? "";
        // the JWT ID token — NOT an OAuth access token
        cleanup();
        resolve(credential);
      };

      this.#initializeOnce(id);

      // OQ-001 pop-up; Google renders its own button (no custom-button trigger
      // is supported by GIS); the user clicks it; a pop-up window opens.
      const container = doc.createElement("div");
      container.setAttribute("data-google-signin", "true");
      (doc.body ?? doc.head)?.appendChild(container);
      renderedContainer = container;
      try {
        id.renderButton(container, {
          theme: "outline",
          size: "large",
          text: "signin_with",
        });
      } catch (err) {
        cleanup();
        reject(
          new GoogleSignInNotConfiguredError(
            `Failed to open Google Sign-In pop-up: ${(err as Error).message}`,
          ),
        );
      }
    });
  }

  /** GIS `initialize` exactly once; callback routes to the active request. */
  #initializeOnce(id: GoogleAccountsId): void {
    if (this.#initialized) return;
    id.initialize({
      client_id: this.clientId,
      callback: (response) => this.#pendingCallback?.(response),
      ux_mode: "popup", // OQ-001 pop-up, NOT redirect; JS API -> callback only
    });
    this.#initialized = true;
  }

  #initialized = false;
  #pendingCallback: ((response: GoogleCredentialResponse) => void) | null = null;
}

/** User closed/cancelled the pop-up or Google signalled no credential. */
function isCancellation(response: GoogleCredentialResponse | undefined): boolean {
  if (!response) return true;
  if (response.cancelled || response.dismissed || response.skipped) return true;
  return typeof response.credential !== "string" || response.credential.length === 0;
}
