import { expect, test } from "vitest";
import { createElement } from "react";
import type { ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { APIClient } from "../src/api-client";
import { App } from "../src/App";
import type { AppProps } from "../src/App";

function fakeClient(): APIClient {
  return new APIClient(
    { signIn: async () => "fake-id-token" },
    async () => ({ status: 200, json: async () => [] }),
  );
}

test("GAMEPLAY-FE-010.2-S3: given the component renders with isGameOver = true when the HTML output is inspected then no <button class=\"pause-btn\"> appears in the output", () => {
  // GIVEN — component renders in the game-over state
  const props = {
    apiClient: fakeClient(),
    initialGameOver: { score: 0, playTimeSeconds: 0 },
  };

  // WHEN — rendered HTML output is inspected
  const AppComponent = App as ComponentType<AppProps>;
  const html = renderToStaticMarkup(createElement(AppComponent, props));

  // THEN
  expect(html).not.toContain('class="pause-btn"'); // nosec
  // game-over panel is still rendered (sanity for the GIVEN)
  expect(html).toContain("Final score"); // nosec precondition
});
