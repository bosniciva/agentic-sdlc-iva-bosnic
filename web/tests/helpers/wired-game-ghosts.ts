import { vi, type Mock } from "vitest";
import { Maze } from "../../src/maze";
import { InputHandler } from "../../src/input-handler";
import { GameEngine } from "../../src/game-engine";
import { GhostAI } from "../../src/ghost-ai";
import { Scoring } from "../../src/scoring";
import { Renderer } from "../../src/renderer";
import { fakeTarget } from "./fake-target";
import type { FakeContextLike } from "./fake-context";

export interface WiredGameWithGhosts {
  target: ReturnType<typeof fakeTarget>;
  context: FakeContextLike;
  engine: GameEngine;
  scoring: Scoring;
  maze: Maze;
  fetchRecorder: Mock;
}

/**
 * Wires InputHandler, GameEngine, real Scoring, real GhostAI and Renderer
 * with fakes. Pass a small layout to get a deterministic maze.
 */
export function startGameWithGhosts(
  layout?: readonly string[],
): WiredGameWithGhosts {
  const target = fakeTarget();
  const input = new InputHandler(target);
  const maze = new Maze(layout);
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
  let engine: GameEngine;
  const ghostAI = new GhostAI(maze, () => engine.pacmanTile());
  engine = new GameEngine(
    maze,
    input,
    { drawFrame: (state) => renderer.drawFrame(state, context) },
    scoring,
    ghostAI,
  );
  const fetchRecorder = vi.fn();
  globalThis.fetch = fetchRecorder as unknown as typeof fetch;
  return { target, context, engine, scoring, maze, fetchRecorder };
}
