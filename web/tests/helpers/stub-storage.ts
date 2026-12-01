import { vi } from "vitest";

/** A write performed against a stubbed Web Storage (or its removal). */
export interface StorageWrite {
  store: string;
  key: string;
  value: string;
}

/** Everything the stubbed session environment recorded. */
export interface StubbedSessionEnv {
  /** All localStorage/sessionStorage writes (should stay empty). */
  writes: StorageWrite[];
  /** All document.cookie writes (should stay empty). */
  cookieWrites: string[];
}

function storageStub(store: string, writes: StorageWrite[]) {
  return {
    setItem: (key: string, value: string) => writes.push({ store, key, value }),
    getItem: (_key: string) => null,
    removeItem: (key: string) =>
      writes.push({ store, key, value: "<removed>" }),
  };
}

class CookieDocumentStub {
  constructor(private readonly sink: string[]) {}
  get cookie(): string {
    return "";
  }
  set cookie(value: string) {
    this.sink.push(value);
  }
}

/**
 * Stubs localStorage, sessionStorage and (optionally) document.cookie so
 * tests can assert that no token is ever persisted. Call
 * vi.unstubAllGlobals() when the test is done.
 */
export function stubSessionEnv(withCookie: boolean): StubbedSessionEnv {
  const writes: StorageWrite[] = [];
  vi.stubGlobal("localStorage", storageStub("localStorage", writes));
  vi.stubGlobal("sessionStorage", storageStub("sessionStorage", writes));
  const cookieWrites: string[] = [];
  if (withCookie) {
    vi.stubGlobal("document", new CookieDocumentStub(cookieWrites));
  }
  return { writes, cookieWrites };
}
