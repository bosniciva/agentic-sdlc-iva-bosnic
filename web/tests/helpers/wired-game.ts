import { vi, type Mock } from "vitest";
import { Maze } from "../../src/maze";
import { InputHandler } from "../../src/input-handler";
import { GameEngine } from "../../src/game-engine";
import { Renderer } from "../../src/renderer";
import { fakeTarget } from "./fake-target";

export type FakeTarget = ReturnType<typeof fakeTarget>;

export interface FakeContext {
  fillStyle: string;
  fillRect: Mock;
  fillText: Mock;
  beginPath: Mock;
  arc: Mock;
  fill: Mock;
}

export interface WiredGame {
  target: FakeTarget;
  context: FakeContext;
  engine: GameEngine;
  fetchRecorder: Mock;
}

/** Wires the real InputHandler, GameEngine and Renderer together with fakes. */
export function startGame(): WiredGame {
  const target = fakeTarget();
  const input = new InputHandler(target);
  const maze = new Maze();
  const context: FakeContext = {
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
  });
  const fetchRecorder = vi.fn();
  globalThis.fetch = fetchRecorder as unknown as typeof fetch;
  return { target, context, engine, fetchRecorder };
}
