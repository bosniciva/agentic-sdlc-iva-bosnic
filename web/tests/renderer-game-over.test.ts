import { describe, expect, test, vi } from "vitest";
import { Renderer } from "../src/renderer";
import { Maze } from "../src/maze";
import type { GameState } from "../src/renderer";

// Minimal walkable maze for renderer tests
const LAYOUT = ["#....#"];

function makeContext() {
  return {
    fillStyle: "" as unknown,
    fillRect: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
  };
}

describe("GAMEPLAY-FE-005.3-S1: renderer draws game-over overlay", () => {
  test("given isGameOver true when drawFrame is called then a game-over message is rendered via fillText", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const ctx = makeContext();
    const renderer = new Renderer();

    // WHEN
    renderer.drawFrame(
      {
        maze,
        pacman: { row: 0, col: 1 },
        isGameOver: true,
        finalScore: 240,
      },
      ctx,
    );

    // THEN — fillText must have been called with a string containing
    // "Game Over" (case-insensitive) at least once
    const calls = ctx.fillText.mock.calls as [string, number, number][];
    const hasGameOver = calls.some(([text]) =>
      text.toLowerCase().includes("game over"),
    );
    expect(hasGameOver).toBe(true); // nosec B101
  });
});

describe("GAMEPLAY-FE-005.3-S2: renderer keeps drawing after game over without state changes", () => {
  test("given a static game-over state when drawFrame is called 60 times then positions are identical across all frames and 0 network calls are made", () => {
    // GIVEN
    const maze = new Maze(LAYOUT);
    const renderer = new Renderer();
    const pacman = { row: 0, col: 1 };
    const ghosts = [{ row: 0, col: 3 }];
    const state: GameState = {
      maze,
      pacman,
      ghosts,
      isGameOver: true,
      finalScore: 500,
      score: 500,
      lives: 0,
    };

    const networkCallCount = { count: 0 };
    const origFetch = globalThis.fetch;
    // @ts-expect-error – replacing fetch with a spy for the network check
    globalThis.fetch = () => { networkCallCount.count++; return Promise.resolve(); };

    // WHEN — 60 frames drawn
    for (let i = 0; i < 60; i++) {
      const ctx = makeContext();
      renderer.drawFrame(state, ctx);

      // THEN — PacMan position unchanged (we pass the same state each time,
      // renderer must not mutate it)
      expect(state.pacman).toEqual({ row: 0, col: 1 }); // nosec B101
      expect(state.ghosts![0]).toEqual({ row: 0, col: 3 }); // nosec B101
    }

    // THEN — no network calls
    expect(networkCallCount.count).toBe(0); // nosec B101

    globalThis.fetch = origFetch;
  });
});
