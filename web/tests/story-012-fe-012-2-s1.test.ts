import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { APIClient } from "../src/api-client";
import { App, type AppProps } from "../src/App";
import { PERSONAL_BEST_KEY } from "../src/constants";
import type { PersonalBestStorage } from "../src/personal-best";

/** In-memory fake implementing the injectable personal-best storage. */
function fakeStorage(initial: Record<string, string> = {}): PersonalBestStorage {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string): string | null {
      return data.has(key) ? (data.get(key) as string) : null;
    },
    setItem(key: string, value: string): void {
      data.set(key, value);
    },
  };
}

function renderWithStorage(storage: PersonalBestStorage): string {
  const apiClient = new APIClient({ signIn: async () => "" });
  return renderToStaticMarkup(
    createElement<AppProps>(App, { apiClient, storage }),
  );
}

test("GAMEPLAY-FE-012.2-S1: given fake storage with no pacman.personalBest key when the component renders then output contains exactly one <span class=\"best-score\"> with text \"Best: 0\"", () => {
  // GIVEN
  const storage = fakeStorage(); // no PERSONAL_BEST_KEY
  expect(storage.getItem(PERSONAL_BEST_KEY)).toBeNull(); // nosec precondition

  // WHEN
  const html = renderWithStorage(storage);

  // THEN
  const spans = html.match(/<span class="best-score">/g) ?? [];
  expect(spans).toHaveLength(1); // nosec — exactly one .best-score span
  expect(html).toContain('<span class="best-score">Best: 0</span>'); // nosec
});
