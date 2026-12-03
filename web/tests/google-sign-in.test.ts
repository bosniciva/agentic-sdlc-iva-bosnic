import { expect, test, vi } from "vitest";

import { loadGoogleIdentityScript, GOOGLE_IDENTITY_SCRIPT_URL, type GoogleSignInWindow } from "../src/google-sign-in";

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
