import { describe, expect, test, vi } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { recordingRenderer } from "./helpers/engine-deps";
import { mutableIntentSource } from "./helpers/mutable-intent";

describe("GAMEPLAY-FE-002.2-S3: Walking over an empty tile does not trigger a pellet event", () => {
  test("given pacman crossing a pellet tile then an empty tile when the engine moves him then the pellet fires exactly one event and the empty tile fires none", () => {
    // GIVEN
    // a maze, a mutable intent and a recording renderer; a pellet-event
    // listener (the Scoring seam) recording every call
    const maze = new Maze();
    const renderer = recordingRenderer();
    const input = mutableIntentSource("right");
    const onPelletCollected = vi.fn();
    const onPowerPelletCollected = vi.fn();
    const engine = new GameEngine(maze, input.source, {
      drawFrame: renderer.drawFrame,
    }, { onPelletCollected, onPowerPelletCollected, currentScore: () => 0 });

    // PacMan starts at (23,14); the tile to the right, (23,15), holds a
    // standard pellet, and the start tile (23,14) has none (P tile)
    const pelletTile = { row: 23, col: 15 };
    expect(maze.hasPellet(pelletTile)).toBe(true); // nosec precondition
    expect(maze.hasPellet({ row: 23, col: 14 })).toBe(false); // nosec precondition

    // WHEN
    // PacMan moves right onto the pellet tile
    engine.tick();

    // THEN (sanity: the pellet tile fired exactly one event and was emptied)
    expect(onPelletCollected).toHaveBeenCalledTimes(1); // nosec
    expect(maze.hasPellet(pelletTile)).toBe(false); // nosec

    // WHEN
    // PacMan moves back left onto the empty start tile
    input.set("left");
    engine.tick();

    // THEN
    // no further pellet event fires for the empty tile
    expect(maze.hasPellet({ row: 23, col: 14 })).toBe(false); // nosec
    expect(onPelletCollected).toHaveBeenCalledTimes(1); // nosec
    expect(onPowerPelletCollected).not.toHaveBeenCalled(); // nosec
  });
});
