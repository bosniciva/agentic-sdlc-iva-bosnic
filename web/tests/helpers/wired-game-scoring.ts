import { vi, type Mock } from "vitest";
import { Maze } from "../../src/maze";
import { InputHandler } from "../../src/input-handler";
import { GameEngine } from "../../src/game-engine";
import { Scoring } from "../../src/scoring";
import { Renderer } from "../../src/renderer";
import { fakeTarget } from "./fake-target";
import type { FakeContextLike } from "./fake-context";

export interface WiredGameWithScoring {
  target: ReturnType<typeof fakeTarget>;
  context: FakeContextLike;
  engine: GameEngine;
  scoring: Scoring;
  maze: Maze;
  fetchRecorder: Mock;
}

/** Wires InputHandler, GameEngine, real Scoring and Renderer with fakes. */
export function startGameWithScoring(): WiredGameWithScoring {
  const target = fakeTarget();
  const input = new InputHandler(target);
  const maze = new Maze();
  const scoring = new Scoring();
  const context: FakeContextLike = {
    fillStyle: "",
    fillRect: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
  };
  const renderer = new Renderer();
  const engine = new GameEngine(maze, input, {
    drawFrame: (state) => renderer.drawFrame(state, context),
  }, scoring);
  const fetchRecorder = vi.fn();
  globalThis.fetch = fetchRecorder as unknown as typeof fetch;
  return { target, context, engine, scoring, maze, fetchRecorder };
}
