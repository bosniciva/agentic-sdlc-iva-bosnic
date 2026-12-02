import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";
import { Scoring } from "../src/scoring";
import { recordingRenderer } from "./helpers/engine-deps";
import { mutableIntentSource } from "./helpers/mutable-intent";

describe("GAMEPLAY-FE-003.2-S3: Frame with ghost updates stays within the frame budget", () => {
  test("given four active ghosts when the engine processes 60 frames then every frame takes at most 16.7 ms and no network call is made", () => {
    // GIVEN
    // the real Maze, Ghost AI and Scoring with four ghosts active
    const fetchRecorder = vi.fn();
    globalThis.fetch = fetchRecorder as unknown as typeof fetch;
    const maze = new Maze();
    const input = mutableIntentSource("left");
    const renderer = recordingRenderer();
    let engine: GameEngine;
    const ghostAI = new GhostAI(maze, () => engine.pacmanTile());
    engine = new GameEngine(
      maze,
      input.source,
      { drawFrame: renderer.drawFrame },
      new Scoring(),
      ghostAI,
    );
    const durations: number[] = [];

    // WHEN
    for (let frame = 0; frame < 60; frame++) {
      const start = performance.now();
      engine.tick();
      durations.push(performance.now() - start);
    }

    // THEN
    expect(durations).toHaveLength(60); // nosec
    expect(Math.max(...durations)).toBeLessThanOrEqual(16.7); // nosec
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
