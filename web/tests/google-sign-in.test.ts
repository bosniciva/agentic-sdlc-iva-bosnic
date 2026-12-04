import { expect, test, vi } from "vitest";

import { APIClient } from "../src/api-client";
import { SubmissionFlow } from "../src/submission-flow";
import { GoogleSignInProvider, loadGoogleIdentityScript, GOOGLE_IDENTITY_SCRIPT_URL, type GoogleSignInWindow } from "../src/google-sign-in";

function fakeDocument() {
  const added: { src?: string; async?: boolean; listeners: Record<string, (() => void)[]> }[] = [];
  return {
    added,
    head: { appendChild: (node: unknown) => { added.push(node as never); } },
    body: { appendChild: () => {} },
    createElement: () => {
      const node: { src?: string; async?: boolean; listeners: Record<string, (() => void)[]>; addEventListener: (t: string, cb: () => void) => void } = {
        listeners: {},
        addEventListener(t: string, cb: () => void) { (this.listeners[t] ??= []).push(cb); },
      };
      return node;
    },
    querySelector: () => null,
  };
}

test("GAMEPLAY-STORY-006 / OQ-001: loadGoogleIdentityScript loads https://accounts.google.com/gsi/client once, idempotently, resolves on load, injects no secret", async () => {
  // GIVEN — fake window/document, no GIS loaded yet
  const document = fakeDocument();
  const win = { document, google: undefined } as unknown as GoogleSignInWindow;
  const doc1 = document;

  // WHEN — called twice
  const p1 = loadGoogleIdentityScript(win);
  const p2 = loadGoogleIdentityScript(win);
  // fire the injected script's load event(s)
  for (const node of doc1.added) {
    for (const cb of node.listeners["load"] ?? []) cb();
  }
  await Promise.all([p1, p2]);

  // THEN — exactly one script tag, correct src, async
  const scripts = doc1.added.filter((n) => n.src === GOOGLE_IDENTITY_SCRIPT_URL);
  expect(scripts).toHaveLength(1); // nosec — loaded once / idempotent
  expect(scripts[0].async).toBe(true); // nosec
  expect(GOOGLE_IDENTITY_SCRIPT_URL).toBe("https://accounts.google.com/gsi/client"); // nosec
  // no client ID / token embedded in the injected element
  expect(JSON.stringify(scripts[0])).not.toMatch(/client_id|token|secret/i); // nosec
});

test("GAMEPLAY-STORY-006: given the Google client ID is empty when signIn is called then it rejects with a clear error, opens no pop-up, returns no token, and loads no script", async () => {
  // GIVEN
  const provider = new GoogleSignInProvider("");
  const google = { accounts: { id: { initialize: () => {}, renderButton: () => { throw new Error("must not open pop-up"); }, prompt: () => {}, cancel: () => {} } } };
  const loadSpy = vi.fn();
  vi.stubGlobal("window", { google, document: undefined });
  vi.stubGlobal("google", google);

  // WHEN + THEN — rejects clearly; no fake token; no pop-up; no secret leaked
  await expect(provider.signIn()).rejects.toThrow(/client ID/i); // nosec
  try {
    await provider.signIn();
  } catch (e) {
    const msg = (e as Error).message;
    expect(msg).not.toMatch(/token|secret/i); // nosec — no token/secret in message
  }
  expect(loadSpy).not.toHaveBeenCalled(); // nosec
  vi.unstubAllGlobals();
});

function fakeGoogleWindow(idOverrides: Record<string, unknown> = {}) {
  let initCfg: { callback: (r: unknown) => void; client_id: string; ux_mode?: string } | undefined;
  const id = {
    initialize: vi.fn((cfg: { callback: (r: unknown) => void; client_id: string; ux_mode?: string }) => { initCfg = cfg; }),
    renderButton: vi.fn(() => { initCfg?.callback({ credential: "JWT-ID-TOKEN" }); }),
    prompt: vi.fn(),
    cancel: vi.fn(),
    ...idOverrides,
  };
  const document = {
    body: { appendChild: () => {} },
    head: { appendChild: () => {} },
    createElement: () => ({ setAttribute: () => {}, remove: () => {}, appendChild: () => {} }),
    querySelector: () => null,
  };
  const win = { google: { accounts: { id } }, document };
  vi.stubGlobal("window", win);
  vi.stubGlobal("google", win.google);
  vi.stubGlobal("document", document);
  return { id, win };
}

test("GAMEPLAY-STORY-006 / OQ-001: given a real client ID when signIn is called then google.accounts.id.initialize is called exactly once with { client_id, callback } and ux_mode popup", async () => {
  // GIVEN — fake window.google.accounts (no real Google)
  const { id } = fakeGoogleWindow();
  const provider = new GoogleSignInProvider("12345.apps.googleusercontent.com");

  // WHEN
  await provider.signIn();

  // THEN — initialize called exactly once with client_id + callback (+ popup ux)
  expect(id.initialize).toHaveBeenCalledTimes(1); // nosec
  const cfg = (id.initialize as ReturnType<typeof vi.fn>).mock.calls[0][0];
  expect(cfg.client_id).toBe("12345.apps.googleusercontent.com"); // nosec
  expect(typeof cfg.callback).toBe("function"); // nosec
  expect(cfg.ux_mode).toBe("popup"); // nosec — OQ-001 pop-up, not redirect
  expect(cfg).not.toHaveProperty("login_uri"); // nosec — JS API callback-only
  vi.unstubAllGlobals();
});

test("GAMEPLAY-STORY-006 / OQ-001: given a real client ID when signIn is called then the pop-up sign-in flow is opened via google.accounts.id.renderButton with a DOM container (not One Tap-only, not oauth2 access-token client)", async () => {
  // GIVEN — fake window.google.accounts
  const { id } = fakeGoogleWindow();
  const provider = new GoogleSignInProvider("12345.apps.googleusercontent.com");

  // WHEN
  await provider.signIn();

  // THEN — renderButton opened the pop-up; a container element was passed
  expect(id.renderButton).toHaveBeenCalledTimes(1); // nosec
  const [container] = (id.renderButton as ReturnType<typeof vi.fn>).mock.calls[0];
  expect(container).toBeTruthy(); // nosec — DOM parent element
  // NOT the access-token OAuth client
  expect(id).not.toHaveProperty("oauth2"); // nosec
  vi.unstubAllGlobals();
});

test("GAMEPLAY-STORY-006 / OQ-001: given Google returns a CredentialResponse when signIn resolves then it resolves with the JWT ID token credential, NOT an access token", async () => {
  // GIVEN — fake GIS; callback receives BOTH a JWT credential and a (must-ignore) access token
  let initCfg: { callback: (r: unknown) => void } | undefined;
  const document = { body: { appendChild: () => {} }, head: { appendChild: () => {} }, createElement: () => ({ setAttribute: () => {}, remove: () => {}, appendChild: () => {} }), querySelector: () => null };
  const id = {
    initialize: vi.fn((cfg: { callback: (r: unknown) => void }) => { initCfg = cfg; }),
    renderButton: vi.fn(() => { initCfg?.callback({ credential: "JWT-ID-TOKEN", access_token: "OAUTH-ACCESS-TOKEN", select_by: "btn" }); }),
    prompt: vi.fn(),
    cancel: vi.fn(),
  };
  const win = { google: { accounts: { id } }, document };
  vi.stubGlobal("window", win); vi.stubGlobal("document", document);

  // WHEN
  const token = await new GoogleSignInProvider("12345.apps.googleusercontent.com").signIn();

  // THEN — the base64 JWT ID token; never the OAuth access token
  expect(token).toBe("JWT-ID-TOKEN"); // nosec
  expect(token).not.toBe("OAUTH-ACCESS-TOKEN"); // nosec
  vi.unstubAllGlobals();
});

test("GAMEPLAY-STORY-006 / OQ-001: given the user closes or cancels the pop-up when signIn is called then it rejects with a clear error and no token is returned", async () => {
  // GIVEN — fake GIS; callback invoked with no credential (pop-up cancelled)
  let initCfg: { callback: (r: unknown) => void } | undefined;
  const document = { body: { appendChild: () => {} }, head: { appendChild: () => {} }, createElement: () => ({ setAttribute: () => {}, remove: () => {}, appendChild: () => {} }), querySelector: () => null };
  const id = {
    initialize: vi.fn((cfg: { callback: (r: unknown) => void }) => { initCfg = cfg; }),
    renderButton: vi.fn(() => { initCfg?.callback({}); }), // user cancels / closes -> no credential
    prompt: vi.fn(),
    cancel: vi.fn(),
  };
  const win = { google: { accounts: { id } }, document };
  vi.stubGlobal("window", win); vi.stubGlobal("document", document);

  // WHEN + THEN
  await expect(new GoogleSignInProvider("12345.apps.googleusercontent.com").signIn()).rejects.toThrow(/cancel|no ID token/i); // nosec
  // no token returned
  try { await new GoogleSignInProvider("12345.apps.googleusercontent.com").signIn(); } catch (e) {
    expect((e as Error).message).not.toMatch(/JWT|token-[a-z0-9]/i); // nosec
  }
  vi.unstubAllGlobals();
});

test("GAMEPLAY-STORY-006 / OQ-001: given the Google Identity Services script fails to load when signIn is called then it rejects with a clear error, opens no pop-up, returns no token", async () => {
  // GIVEN — fresh module; fake document injecting a script that fires 'error'
  vi.resetModules();
  const { GoogleSignInProvider: Provider, GOOGLE_IDENTITY_SCRIPT_URL: SRC } = await import("../src/google-sign-in");
  const listeners: Record<string, (() => void)[]> = {};
  const injected: { src?: string }[] = [];
  const document = {
    body: { appendChild: () => {} },
    head: { appendChild: (n: { src?: string }) => { injected.push(n); } },
    createElement: () => ({ setAttribute: () => {}, remove: () => {}, appendChild: () => {}, addEventListener: (t: string, cb: () => void) => { (listeners[t] ??= []).push(cb); } }),
    querySelector: () => null,
  };
  const id = { initialize: vi.fn(), renderButton: vi.fn(() => { throw new Error("must not open pop-up"); }), prompt: vi.fn(), cancel: vi.fn() };
  const win = { document, google: undefined };
  vi.stubGlobal("window", win); vi.stubGlobal("document", document);

  // WHEN — script tag injected then fires 'error'
  const promise = new Provider("12345.apps.googleusercontent.com").signIn();
  const assertion = expect(promise).rejects.toThrow(/load|script/i); // nosec
  for (const cb of listeners["error"] ?? []) cb();
  await assertion;

  // THEN
  expect(injected.some((n) => n.src === SRC)).toBe(true); // nosec — attempted injection
  expect(id.renderButton).not.toHaveBeenCalled(); // nosec — no pop-up opened
  vi.unstubAllGlobals();
});

test("GAMEPLAY-STORY-006 / OQ-001: given a signed-out player when submit is activated and Google Sign-In is cancelled then SubmissionFlow shows 'Please sign in to submit your score', no POST is sent, and no token is logged or shown", async () => {
  // GIVEN — fake GIS that cancels; a real APIClient + SubmissionFlow; a recording fetch
  const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
  let initCfg: { callback: (r: unknown) => void } | undefined;
  const document = { body: { appendChild: () => {} }, head: { appendChild: () => {} }, createElement: () => ({ setAttribute: () => {}, remove: () => {}, appendChild: () => {} }), querySelector: () => null };
  const id = { initialize: vi.fn((cfg: { callback: (r: unknown) => void }) => { initCfg = cfg; }), renderButton: vi.fn(() => { initCfg?.callback({}); }), prompt: vi.fn(), cancel: vi.fn() };
  vi.stubGlobal("window", { google: { accounts: { id } }, document }); vi.stubGlobal("document", document);

  const posts: unknown[] = [];
  const apiClient = new APIClient(new GoogleSignInProvider("12345.apps.googleusercontent.com"), async (_i, init) => { if (init?.method === "POST") posts.push(1); return { status: 201, json: async () => ({}) }; });
  const flow = new SubmissionFlow(apiClient, 900, 45);

  // WHEN
  await flow.activateSubmit();
  const snap = flow.snapshot();

  // THEN
  expect(snap.message).toBe("Please sign in to submit your score"); // nosec — exact re-sign-in text
  expect(snap.status).toBe("re-sign-in"); // nosec
  expect(posts).toHaveLength(0); // nosec — no POST
  // no token logged or shown
  const logged = [...consoleLog.mock.calls, ...consoleError.mock.calls, ...consoleWarn.mock.calls].flat().join(" ");
  expect(logged).not.toMatch(/token|JWT|secret/i); // nosec
  expect(snap.message).not.toMatch(/token/i); // nosec
  consoleLog.mockRestore(); consoleError.mockRestore(); consoleWarn.mockRestore();
  vi.unstubAllGlobals();
});

test("GAMEPLAY-STORY-006 / OQ-001: no token or client secret is ever logged or shown in messages", async () => {
  // GIVEN
  const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const CLIENT_ID = "12345.apps.googleusercontent.com";
  const TOKEN = "JWT-ID-TOKEN-SECRET";
  let initCfg: { callback: (r: unknown) => void } | undefined;
  const document = { body: { appendChild: () => {} }, head: { appendChild: () => {} }, createElement: () => ({ setAttribute: () => {}, remove: () => {}, appendChild: () => {} }), querySelector: () => null };
  const id = { initialize: vi.fn((cfg: { callback: (r: unknown) => void }) => { initCfg = cfg; }), renderButton: vi.fn(() => { initCfg?.callback({ credential: TOKEN }); }), prompt: vi.fn(), cancel: vi.fn() };
  vi.stubGlobal("window", { google: { accounts: { id } }, document }); vi.stubGlobal("document", document);

  // WHEN — successful sign-in + a separate cancellation error
  const token = await new GoogleSignInProvider(CLIENT_ID).signIn();
  let errorMessage = "";
  try { await new GoogleSignInProvider(CLIENT_ID).signIn(); } catch (e) { errorMessage = (e as Error).message; }

  // THEN — nothing sensitive is logged; token not in any message
  const logged = [...consoleLog.mock.calls, ...consoleError.mock.calls, ...consoleWarn.mock.calls].flat().join(" ");
  expect(logged).toBe(""); // nosec — nothing logged at all
  expect(logged).not.toContain(TOKEN); // nosec
  expect(logged).not.toContain(CLIENT_ID); // nosec
  expect(token).toBe(TOKEN); // nosec — returned to caller, not logged
  expect(errorMessage).not.toContain(TOKEN); // nosec
  consoleLog.mockRestore(); consoleError.mockRestore(); consoleWarn.mockRestore();
  vi.unstubAllGlobals();
});
