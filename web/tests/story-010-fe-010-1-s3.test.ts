import { expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import type { GhostSource } from "../src/game-engine";
import { Maze, type Tile } from "../src/maze";
import { Scoring } from "../src/scoring";
import { recordingRenderer } from "./helpers/engine-deps";

test("GAMEPLAY-FE-010.1-S3: given a game in progress at tick 10 with vulnerability ticks remaining = 20 when paused, advance(2000) discarded, resumed, and advance(125) called then the tick counter is 11 (one tick after resume), vulnerability ticks remaining = 19, renderer.drawFrame called exactly once since resume", () => {
  // GIVEN
  const maze = new Maze(["#Po#...GGGG#"]);
  const ghostAI: GhostSource = {
    nextMove: (ghost: Tile): Tile => ghost,
    nextStep: (ghost: Tile): Tile => ghost,
    isVulnerableByIndex: (): boolean => true,
    makeVulnerable: (): void => {},
    clearVulnerableByIndex: (): void => {},
    endVulnerable: (): void => {},
  };
  const renderer = recordingRenderer();
  let intent: "right" | null = "right";
  const engine = new GameEngine(
    maze,
    { currentIntent: () => intent },
    renderer,
    new Scoring(),
    ghostAI,
  );

  // Reach a paused checkpoint with 20 vulnerability ticks remaining.
  engine.advance(125); // power pellet collected; intent right is blocked afterwards
  intent = null;
  while (engine.vulnerabilityTicksRemaining() !== 20) engine.tick();
  const tickAtPause = engine.tickCount();
  expect(engine.vulnerabilityTicksRemaining()).toBe(20); // nosec precondition
  expect(engine.isPaused()).toBe(false); // nosec precondition

  engine.pause();
  renderer.frames.length = 0;

  // WHEN
  engine.advance(2000); // called while paused — discarded
  engine.resume();
  expect(engine.isPaused()).toBe(false); // nosec
  expect(engine.vulnerabilityTicksRemaining()).toBe(20); // nosec
  expect(renderer.frames).toHaveLength(0); // nosec precondition
  renderer.frames.length = 0; // count renderer calls since resume
  engine.advance(125);

  // THEN
  expect(engine.tickCount()).toBe(tickAtPause + 1); // nosec
  expect(engine.vulnerabilityTicksRemaining()).toBe(19); // nosec
  expect(renderer.frames).toHaveLength(1); // nosec
});
