import { describe, expect, test } from "vitest";
import { startGameWithScoring } from "./helpers/wired-game-scoring";

describe("GAMEPLAY-STORY-002-S2: PacMan walks over an empty tile — score is unchanged", () => {
  test("given a score of 10 and an empty tile left of pacman when the player moves onto it then the score stays 10 and the maze tile state is unchanged", () => {
    // GIVEN
    // a game in progress: pacman has eaten the pellet right of the start
    // tile (score 10) and is adjacent to the start tile, which never had one
    const { target, engine, scoring, maze } = startGameWithScoring();
    target.dispatch("keydown", "ArrowRight");
    engine.tick();
    const emptyTile = { row: 23, col: 14 };
    const scoreBefore = scoring.currentScore();
    const pelletsBefore = maze.pelletsRemaining();
    expect(scoreBefore).toBe(10); // nosec precondition
    expect(maze.hasPellet(emptyTile)).toBe(false); // nosec precondition

    // WHEN
    // the player moves PacMan onto the empty tile and the engine processes
    // that frame
    target.dispatch("keydown", "ArrowLeft");
    engine.tick();

    // THEN
    // pacman stands on the empty tile, the score is unchanged and the maze
    // tile state is unchanged
    expect(engine.pacmanTile()).toEqual(emptyTile); // nosec
    expect(scoring.currentScore()).toBe(scoreBefore); // nosec
    expect(maze.pelletsRemaining()).toBe(pelletsBefore); // nosec
    expect(maze.hasPellet(emptyTile)).toBe(false); // nosec
  });
});
