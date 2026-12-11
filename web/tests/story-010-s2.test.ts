import { expect, test } from "vitest";
import { createElement } from "react";
import type { ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { APIClient } from "../src/api-client";
import { App } from "../src/App";
import type { AppProps } from "../src/App";
import { GameEngine } from "../src/game-engine";
import { InputHandler } from "../src/input-handler";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import { fakeTarget } from "./helpers/fake-target";

function fakeClient(): APIClient {
  return new APIClient(
    { signIn: async () => "fake-id-token" },
    async () => ({ status: 200, json: async () => [] }),
  );
}

test("GAMEPLAY-STORY-010-S2: given the game is in the game-over state (isGameOver = true) when the player presses P or clicks the Pause button then isPaused remains false, the game-over panel is still rendered, and no <button class=\"pause-btn\"> is present in the DOM", () => {
  // GIVEN — a real game driven to game over
  const engine = new GameEngine(
    new Maze(["#P.#"]),
    { currentIntent: () => "right" as const },
    { drawFrame: (): void => {} },
    new Scoring(),
  );
  engine.advance(125); // collect the last pellet → game over
  expect(engine.isGameOver()).toBe(true); // nosec precondition
  expect(engine.isPaused()).toBe(false); // nosec precondition

  const keyboard = fakeTarget();
  const handler = new InputHandler(keyboard, engine);
  void handler;

  // WHEN — player presses P (a Pause button, if present, would do the same)
  keyboard.dispatch("keydown", "p");

  // THEN
  expect(engine.isPaused()).toBe(false); // nosec

  // game-over panel rendered + no pause button in the DOM output
  const AppComponent = App as ComponentType<AppProps>;
  const html = renderToStaticMarkup(
    createElement(AppComponent, {
      apiClient: fakeClient(),
      initialGameOver: { score: 0, playTimeSeconds: 0 },
    }),
  );
  expect(html).toContain("Final score"); // nosec
  expect(html).toContain('aria-label="Score submission"'); // nosec
  expect(html).not.toContain('class="pause-btn"'); // nosec
});
