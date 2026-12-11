import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { APIClient } from "../src/api-client";
import { App, type AppProps } from "../src/App";
import { loadBest, type PersonalBestStorage } from "../src/personal-best";

/** Fake storage whose `getItem` always throws SecurityError. */
function throwingGetItemStorage(): PersonalBestStorage {
  return {
    getItem(_key: string): string | null {
      throw new DOMException("SecurityError", "SecurityError");
    },
    setItem(_key: string, _value: string): void {
      // writes are not exercised
    },
  };
}

test("GAMEPLAY-FE-012.3-S2: given fake storage whose getItem always throws SecurityError when loadBest(storage) is called then it returns 0, no exception propagates, and the component renders \"Best: 0\"", () => {
  // GIVEN
  const storage = throwingGetItemStorage();
  let noExceptionPropagated = true;
  let result = -1;

  // WHEN
  try {
    result = loadBest(storage);
  } catch {
    noExceptionPropagated = false;
  }

  // THEN
  expect(result).toBe(0); // nosec
  expect(noExceptionPropagated).toBe(true); // nosec

  // …and the component renders Best: 0
  const apiClient = new APIClient({ signIn: async () => "" });
  const html = renderToStaticMarkup(
    createElement<AppProps>(App, { apiClient, storage }),
  );
  expect(html).toContain('<span class="best-score">Best: 0</span>'); // nosec
});
