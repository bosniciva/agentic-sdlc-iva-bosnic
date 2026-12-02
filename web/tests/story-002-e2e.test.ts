import { describe, expect, test } from "vitest";
import type { Tile } from "../src/maze";
import { startGameWithScoring } from "./helpers/wired-game-scoring";

describe("GAMEPLAY-STORY-002-S1: PacMan eats a pellet — score increases and pellet is removed", () => {
  test("given a game in progress with a pellet right of pacman when the player moves right then the pellet is removed, the score is 10 and the frame shows score and empty tile with 0 network calls", () => {
    // GIVEN
    // a game in progress with the real InputHandler, GameEngine, Maze,
    // Scoring and Renderer wired on fake browser APIs; pacman is on the
    // start tile (23,14) and the tile to the right (23,15) holds a pellet
    const { target, context, engine, scoring, maze, fetchRecorder } =
      startGameWithScoring();
    const pelletTile = { row: 23, col: 15 };
    expect(maze.hasPellet(pelletTile)).toBe(true); // nosec precondition

    // WHEN
    // the player moves PacMan onto the pellet tile and the engine
    // processes that frame
    target.dispatch("keydown", "ArrowRight");
    engine.tick();

    // THEN
    // the pellet is removed from the maze (the tile is empty)
    expect(maze.hasPellet(pelletTile)).toBe(false); // nosec
    // Scoring added PELLET_POINTS (10) to the current score
    expect(scoring.currentScore()).toBe(10); // nosec
    // pacman stands on the pellet tile
    expect(engine.pacmanTile()).toEqual({ row: 23, col: 15 } as Tile); // nosec
    // the renderer drew the updated score in the same frame
    const texts = context.fillText.mock.calls.map((call) => String(call[0]));
    expect(texts.some((t) => t.includes("10"))).toBe(true); // nosec
    // the now-empty tile no longer draws a pellet circle: no radius-2
    // arc at the centre of (23,15)
    const pelletArcs = context.arc.mock.calls.filter(
      (call) => call[2] === 2 && call[0] === 15 * 16 + 8 && call[1] === 23 * 16 + 8,
    );
    expect(pelletArcs).toHaveLength(0); // nosec
    // 0 network requests were made
    expect(fetchRecorder).not.toHaveBeenCalled(); // nosec
  });
});
