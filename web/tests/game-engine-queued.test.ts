import { describe, expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import { Maze } from "../src/maze";
import { recordingRenderer } from "./helpers/engine-deps";

// Helpers for a mutable intent store (lets us switch intent mid-test).
function mutableIntent(initial: "up" | "down" | "left" | "right" | null) {
  let intent = initial;
  return {
    source: { currentIntent: () => intent },
    set(i: typeof initial) {
      intent = i;
    },
  };
}

// Fixed-layout geometry this test relies on (row 23 corridor):
//   row 23: #o..##........P.......##..o#  → cols 6–21 walkable
//   row 22: #.####.#####.##.#####.####.#  → (22,13) '#', (22,12) '.'
// So from (23,13): up is blocked, and from (23,12): up is open.
describe("GAMEPLAY-FE-001.1-S3: Queued turn — keep moving until turn is possible", () => {
  /**
   * Part A: queued turn blocked → PacMan keeps moving in the current
   * direction. From start (23,14): one tick "left" → (23,13),
   * currentDir "left". Queue "up": (22,13) is a wall → next tick keeps
   * going left → (23,12).
   */
  test("given current dir left and intent up blocked when tick is called then pacman continues left", () => {
    // GIVEN
    const maze = new Maze();
    const renderer = recordingRenderer();
    const input = mutableIntent("left");
    const engine = new GameEngine(maze, input.source, {
      drawFrame: renderer.drawFrame,
    });

    // establish currentDir = "left" with one tick
    engine.tick(); // (23,14) → (23,13)
    expect(engine.pacmanTile()).toEqual({ row: 23, col: 13 }); // nosec sanity

    // the tile above (22,13) must be a wall for this test to be meaningful
    expect(maze.isWalkable({ row: 22, col: 13 })).toBe(false); // nosec layout check

    // WHEN — queue a turn that is blocked
    input.set("up");
    engine.tick();

    // THEN — PacMan kept moving left, not stopping
    expect(engine.pacmanTile()).toEqual({ row: 23, col: 12 }); // nosec
    expect(renderer.frames).toHaveLength(2); // nosec
  });

  /**
   * Part B: when the queued intent tile becomes walkable PacMan turns,
   * and the new direction becomes the current direction.
   * From (23,12): queue "up" → (22,12) is '.' → tick moves up to (22,12).
   * Then intent "right" is blocked ((22,13) is '#'), but currentDir is
   * "up" and (21,12) is '.' → the next tick moves up again, proving the
   * current direction became "up".
   */
  test("given current dir left and intent up walkable when tick is called then pacman turns up and current direction becomes up", () => {
    // GIVEN
    const maze = new Maze();
    const renderer = recordingRenderer();
    const input = mutableIntent("left");
    const engine = new GameEngine(maze, input.source, {
      drawFrame: renderer.drawFrame,
    });

    // navigate: one tick left to (23,13), then a blocked "up" keeps left
    engine.tick(); // (23,14) → (23,13)
    input.set("up");
    engine.tick(); // blocked → keeps left → (23,12)
    expect(engine.pacmanTile()).toEqual({ row: 23, col: 12 }); // nosec sanity

    // the tile above (22,12) must be walkable for the turn
    expect(maze.isWalkable({ row: 22, col: 12 })).toBe(true); // nosec layout check
    expect(maze.isWalkable({ row: 21, col: 12 })).toBe(true); // nosec layout check
    // and right from (22,12) must be blocked so the next tick can only
    // fall through to the current direction
    expect(maze.isWalkable({ row: 22, col: 13 })).toBe(false); // nosec layout check

    // WHEN — up is now walkable: PacMan turns up
    engine.tick(); // (23,12) → (22,12), currentDir becomes "up"

    // THEN — the turn happened
    expect(engine.pacmanTile()).toEqual({ row: 22, col: 12 }); // nosec

    // WHEN — intent "right" is blocked; only the current direction "up"
    // can carry PacMan to (21,12)
    input.set("right");
    engine.tick();

    // THEN — PacMan continued up: current direction is "up"
    expect(engine.pacmanTile()).toEqual({ row: 21, col: 12 }); // nosec
  });

  /**
   * Part C: no current direction and intent blocked → PacMan stays put.
   * PacMan starts at (23,14); (22,14) is a wall, and no move has happened
   * yet, so there is no fallback direction.
   */
  test("given no current direction and intent blocked when tick is called then pacman stays put", () => {
    // GIVEN
    const maze = new Maze();
    const renderer = recordingRenderer();
    const input = mutableIntent("up");
    const engine = new GameEngine(maze, input.source, {
      drawFrame: renderer.drawFrame,
    });

    // confirm wall above start tile
    expect(maze.isWalkable({ row: 22, col: 14 })).toBe(false); // nosec

    // WHEN
    engine.tick();

    // THEN
    expect(engine.pacmanTile()).toEqual({ row: 23, col: 14 }); // nosec
  });
});
