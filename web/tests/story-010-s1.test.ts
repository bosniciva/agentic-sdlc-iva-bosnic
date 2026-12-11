import { expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import type { GhostSource } from "../src/game-engine";
import { InputHandler } from "../src/input-handler";
import { Maze, type Tile } from "../src/maze";
import { Scoring } from "../src/scoring";
import { fakeInput } from "./helpers/engine-deps";
import { fakeTarget } from "./helpers/fake-target";

test("GAMEPLAY-STORY-010-S1: given a game in progress with score 200, lives 2, tick counter at 10, and all four ghosts moving when P is pressed, 2 seconds (advance(2000)) pass, P is pressed again, and one more advance(125) is called then PacMan's position is unchanged from before the pause during paused time, the tick counter is 11 (one tick after resume, not 10 + 16 ticks for the 2 seconds), ghost positions are unchanged from before the pause during paused time, and 0 network calls are made throughout", () => {
  // GIVEN
  const maze = new Maze(["#PGGGGo#"]);
  expect(maze.ghostStarts()).toHaveLength(4); // nosec precondition
  const scoring = new Scoring();
  scoring.onGhostEaten(); // +200 score
  scoring.onCollision(); // 3 → 2 lives
  expect(scoring.currentScore()).toBe(200); // nosec precondition
  expect(scoring.livesRemaining()).toBe(2); // nosec precondition

  const movementQueries: number[] = [];
  const ghostAI: GhostSource = {
    nextMove: (ghost: Tile): Tile => ghost,
    nextStep: (ghost: Tile, _i: number, frame: number): Tile => {
      movementQueries.push(frame);
      return ghost;
    },
    makeVulnerable: (): void => {},
    clearVulnerableByIndex: (): void => {},
    endVulnerable: (): void => {},
  };
  const engine = new GameEngine(
    maze,
    fakeInput(null),
    { drawFrame: (): void => {} },
    scoring,
    ghostAI,
  );

  for (let i = 0; i < 9; i++) engine.tick(); // tick counter at 10 requires one more
  engine.tick();
  expect(engine.tickCount()).toBe(10); // nosec precondition
  expect(scoring.currentScore()).toBe(200); // nosec precondition
  expect(scoring.livesRemaining()).toBe(2); // nosec precondition

  const keyboard = fakeTarget();
  const inputHandler = new InputHandler(keyboard, engine);
  void inputHandler;

  const pacmanAtPause = engine.pacmanTile();
  const ghostsAtPause = engine.ghostTiles();
  const movingCheckpoint = movementQueries.length;
  expect(movingCheckpoint).toBeGreaterThan(0); // nosec precondition — ghosts moving

  const fetchSpy = vi.fn();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchSpy as unknown as typeof fetch;

  // WHEN — press P (or click Pause); 2 s paused; press P again (Resume); one tick
  keyboard.dispatch("keydown", "p"); // pause
  expect(engine.isPaused()).toBe(true); // nosec precondition
  const queriesAtPause = movementQueries.length;

  engine.advance(2000); // 2 real seconds while paused (would be 16 ticks)

  keyboard.dispatch("keydown", "P"); // resume
  expect(engine.isPaused()).toBe(false); // nosec precondition

  // THEN — paused time added no time debt
  expect(engine.pacmanTile()).toEqual(pacmanAtPause); // nosec
  expect(engine.ghostTiles()).toEqual(ghostsAtPause); // nosec
  expect(movementQueries.length).toBe(queriesAtPause); // nosec
  expect(engine.tickCount()).toBe(10); // nosec

  // WHEN — one more advance(125) after resume
  engine.advance(125);

  // THEN
  expect(engine.tickCount()).toBe(11); // nosec — one tick after resume, not 10 + 16
  expect(engine.tickCount()).not.toBe(26); // nosec
  expect(fetchSpy).not.toHaveBeenCalled(); // nosec — 0 network calls throughout

  globalThis.fetch = originalFetch;
});
