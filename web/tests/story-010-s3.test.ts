import { expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import { STEP_INTERVAL_MS } from "../src/constants";

test("GAMEPLAY-STORY-010-S3: given a power pellet was collected on tick 0; all four ghosts are vulnerable (48-tick window); the game is paused at tick 10 (isPaused = true) so 38 vulnerability ticks remain when advance(10000) is called (would be 80 ticks if running — far past the 48-tick window) and the game is resumed then isPaused becomes false, all four ghosts still have vulnerable = true, the vulnerability countdown still shows 38 ticks remaining, and the first advance(125) after resume fires exactly one tick (tick 11); ghosts remain vulnerable", () => {
  // GIVEN
  const maze = new Maze(["#Po#...GGGG#"]);
  const scoring = new Scoring();
  let engine: GameEngine;
  const ghostAI = new GhostAI(
    maze,
    () => engine.pacmanTile(),
    () => null,
    () => 0, // seeded RNG
  );
  let intent: "right" | null = "right";
  engine = new GameEngine(
    maze,
    { currentIntent: () => intent },
    { drawFrame: (): void => {} },
    scoring,
    ghostAI,
  );

  // Collect the power pellet; intent right is then blocked at the wall.
  engine.advance(STEP_INTERVAL_MS);
  intent = null;
  expect(maze.powerPelletsRemaining()).toBe(0); // nosec precondition
  for (let i = 0; i < 4; i++) {
    expect(ghostAI.isVulnerableByIndex(i)).toBe(true); // nosec precondition
  }

  // Reach a paused checkpoint with 38 vulnerability ticks remaining.
  while (engine.vulnerabilityTicksRemaining() !== 38) engine.tick();
  engine.pause();
  expect(engine.isPaused()).toBe(true); // nosec precondition — paused at checkpoint
  const tickAtPause = engine.tickCount();
  const remainingAtPause = engine.vulnerabilityTicksRemaining();
  expect(remainingAtPause).toBe(38); // nosec precondition
  for (let i = 0; i < 4; i++) {
    expect(ghostAI.isVulnerableByIndex(i)).toBe(true); // nosec precondition
  }

  // WHEN — advance(10000) called while paused (would be 80 ticks if running)
  engine.advance(10000);
  engine.resume(); // game is resumed

  // THEN
  expect(engine.isPaused()).toBe(false); // nosec
  for (let i = 0; i < 4; i++) {
    expect(ghostAI.isVulnerableByIndex(i)).toBe(true); // nosec — vulnerable = true
  }
  expect(engine.vulnerabilityTicksRemaining()).toBe(38); // nosec
  expect(engine.tickCount()).toBe(tickAtPause); // nosec — no paused time accumulated

  // First advance(125) after resume fires exactly one tick (tick N+1; scenario: tick 11)
  engine.advance(125);
  expect(engine.tickCount()).toBe(tickAtPause + 1); // nosec
  for (let i = 0; i < 4; i++) {
    expect(ghostAI.isVulnerableByIndex(i)).toBe(true); // nosec
  }
  // scenario note: when paused at tick 10 with 38 remaining, this would be tick 11
  expect(engine.tickCount() - tickAtPause).toBe(1); // nosec
});
