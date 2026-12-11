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

test("GAMEPLAY-FE-012.2-S2: given fake storage with pacman.personalBest=\"1500\" after a 1500-score game over when the component renders then output contains exactly one <span class=\"best-score\"> with text \"Best: 1500\"", () => {
  // GIVEN
  const storage = fakeStorage({ [PERSONAL_BEST_KEY]: "1500" }); // pacman.personalBest=1500
  expect(storage.getItem(PERSONAL_BEST_KEY)).toBe("1500"); // nosec precondition

  // WHEN
  const html = renderWithStorage(storage);

  // THEN
  const spans = html.match(/<span class="best-score">/g) ?? [];
  expect(spans).toHaveLength(1); // nosec — exactly one .best-score span
  expect(html).toContain('<span class="best-score">Best: 1500</span>'); // nosec
});
