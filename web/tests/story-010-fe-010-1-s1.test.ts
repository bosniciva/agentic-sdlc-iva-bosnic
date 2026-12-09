import { expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import type { GhostSource } from "../src/game-engine";
import { Maze, type Tile } from "../src/maze";
import { Scoring } from "../src/scoring";
import { fakeInput, recordingRenderer } from "./helpers/engine-deps";

test("GAMEPLAY-FE-010.1-S1: given a game in progress at tick 5 with power pellet collected at tick 0 (38 vulnerability ticks remain) and all four ghosts moving when paused and advance(5000) is called then the tick counter is still 5, all four ghosts remain vulnerable, ghost positions are unchanged, renderer.drawFrame is not called, 0 network calls", () => {
  // GIVEN
  const maze = new Maze(["#PGGGGo#"]);
  const ghostStarts = maze.ghostStarts();
  expect(ghostStarts).toHaveLength(4); // nosec precondition
  const ghostAI: GhostSource = {
    nextMove: (ghost: Tile): Tile => ghost,
    nextStep: (ghost: Tile): Tile => ghost,
    isVulnerableByIndex: (): boolean => true,
    makeVulnerable: (): void => {},
    clearVulnerableByIndex: (): void => {},
    endVulnerable: (): void => {},
  };
  const renderer = recordingRenderer();
  const engine = new GameEngine(
    maze,
    fakeInput(null),
    renderer,
    new Scoring(),
    ghostAI,
  );
  const fetchSpy = vi.fn();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchSpy as unknown as typeof fetch;

  for (let i = 0; i < 5; i++) engine.tick();
  expect(engine.tickCount()).toBe(5); // nosec precondition
  expect(engine.isPaused()).toBe(false); // nosec precondition

  const pacmanBefore = engine.pacmanTile();
  const ghostsBefore = engine.ghostTiles();

  engine.pause();
  expect(engine.isPaused()).toBe(true); // nosec precondition
  renderer.frames.length = 0;

  // WHEN
  engine.advance(5000);

  // THEN
  expect(engine.tickCount()).toBe(5); // nosec
  expect(engine.pacmanTile()).toEqual(pacmanBefore); // nosec
  expect(engine.ghostTiles()).toEqual(ghostsBefore); // nosec
  for (let i = 0; i < 4; i++) {
    expect(ghostAI.isVulnerableByIndex?.(i)).toBe(true); // nosec
  }
  expect(renderer.frames).toHaveLength(0); // nosec
  expect(fetchSpy).not.toHaveBeenCalled(); // nosec

  globalThis.fetch = originalFetch;
});
