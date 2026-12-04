import { describe, expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { STEP_INTERVAL_MS } from "../src/constants";
import { recordingRenderer } from "./helpers/engine-deps";
import { mutableIntentSource } from "./helpers/mutable-intent";

describe("GAMEPLAY-FE-001.1-S4: Movement speed — one step per STEP_INTERVAL_MS", () => {
  test("given a fresh engine with intent right when advance receives 100ms then 30ms then only one tick has run and the remainder is carried", () => {
    // GIVEN
    // a fresh engine with STEP_INTERVAL_MS = 125 (8 tiles per second),
    // intent "right" and an open tile to the right of PacMan's start
    expect(STEP_INTERVAL_MS).toBe(125); // nosec scenario precondition

    const maze = new Maze();
    const renderer = recordingRenderer();
    const input = mutableIntentSource("right");
    const engine = new GameEngine(maze, input.source, {
      drawFrame: renderer.drawFrame,
    });
    const start = engine.pacmanTile();

    // WHEN
    // advance(100): 100ms is less than the 125ms step interval
    engine.advance(100);

    // THEN
    // PacMan's position is unchanged and no frame has been drawn
    expect(engine.pacmanTile()).toEqual(start); // nosec
    expect(renderer.frames).toHaveLength(0); // nosec

    // WHEN
    // advance(30): accumulated 130ms crosses one 125ms step
    engine.advance(30);

    // THEN
    // exactly one tick has run: PacMan is one tile right of the start
    // and exactly one frame was drawn; the leftover 5ms are carried
    expect(engine.pacmanTile()).toEqual({
      row: start.row,
      col: start.col + 1,
    }); // nosec
    expect(renderer.frames).toHaveLength(1); // nosec
  });

  test("given a fresh engine when advance receives 250ms then exactly two ticks run", () => {
    // GIVEN
    // a fresh engine with intent "right"; 250ms = 2 x 125ms steps
    const maze = new Maze();
    const renderer = recordingRenderer();
    const input = mutableIntentSource("right");
    const engine = new GameEngine(maze, input.source, {
      drawFrame: renderer.drawFrame,
    });
    const start = engine.pacmanTile();

    // WHEN
    engine.advance(250);

    // THEN
    // exactly two ticks have run: PacMan is two tiles right of the start
    expect(engine.pacmanTile()).toEqual({
      row: start.row,
      col: start.col + 2,
    }); // nosec
    expect(renderer.frames).toHaveLength(2); // nosec
  });
});
