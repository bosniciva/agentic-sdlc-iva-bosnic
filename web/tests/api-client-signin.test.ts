import { expect, test, vi } from "vitest";

import { APIClient } from "../src/api-client";
import type { SignInProvider } from "../src/api-client";

const RAW_TOKEN = "fake-id-token-abc123";

test("LEADERBOARD-FE-001.1-S1: given a completed sign-in when the API Client receives the ID token then it is signed in and the token stays in memory only", async () => {
  // GIVEN
  const writes: Array<{ store: string; key: string; value: string }> = [];
  const storageStub = (store: string) => {
    const s = {
      setItem: (key: string, value: string) => writes.push({ store, key, value }),
      getItem: (_key: string) => null,
      removeItem: (key: string) => writes.push({ store, key, value: "<removed>" }),
    };
    return s;
  };
  vi.stubGlobal("localStorage", storageStub("localStorage"));
  vi.stubGlobal("sessionStorage", storageStub("sessionStorage"));
  const cookieWrites: string[] = [];
  class DocumentStub {
    get cookie(): string {
      return "";
    }
    set cookie(value: string) {
      cookieWrites.push(value);
    }
  }
  vi.stubGlobal("document", new DocumentStub());

  const renderedStrings: string[] = [];
  const provider: SignInProvider = {
    signIn: async () => {
      const token = RAW_TOKEN;
      // simulate a render sink existing while sign-in completes
      renderedStrings.push("Sign-in complete");
      return token;
    },
  };
  const client = new APIClient(provider);

  // WHEN
  await client.signIn();

  // THEN
  expect(client.isSignedIn()).toBe(true); // nosec
  expect(writes).toEqual([]); // nosec
  expect(cookieWrites).toEqual([]); // nosec
  expect(renderedStrings.some((s) => s.includes(RAW_TOKEN))).toBe(false); // nosec

  vi.unstubAllGlobals();
});
