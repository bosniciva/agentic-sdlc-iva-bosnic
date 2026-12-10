import { describe, expect, test, vi } from "vitest";
import { GameEngine, type GhostSource } from "../src/game-engine";
import { Maze, type Tile } from "../src/maze";

function otherGhostsUnchanged(ghost: Tile, index: number): Tile {
  void index;
  return { row: ghost.row, col: ghost.col };
}

describe("GAMEPLAY-FE-011.5-S2: each GhostState.direction reflects the last tile moved", () => {
  test("GAMEPLAY-FE-011.5-S2: given ghost 0 moved up on the previous tick when advance 125ms moves ghost 0 right then direction was up before this tick and is right after", () => {
    // GIVEN
    const maze = new Maze();
    const starts = maze.ghostStarts();
    let ghost0MoveCount = 0;

    const ghostAI: GhostSource = {
      nextStep(ghost: Tile, ghostIndex: number): Tile {
        if (ghostIndex !== 0) return otherGhostsUnchanged(ghost, ghostIndex);
        ghost0MoveCount += 1;
        if (ghost0MoveCount === 1) {
          return { row: ghost.row - 1, col: ghost.col };
        }
        if (ghost0MoveCount === 2) {
          return { row: ghost.row, col: ghost.col + 1 };
        }
        return { row: ghost.row, col: ghost.col };
      },
      nextMove(ghost: Tile): Tile {
        return { row: ghost.row, col: ghost.col };
      },
    };

    const engine = new GameEngine(
      maze,
      { currentIntent: () => null },
      { drawFrame: vi.fn() },
      undefined,
      ghostAI,
    );

    expect(starts[0]).toBeDefined(); // nosec B101

    // GIVEN — on the previous tick Ghost 0 moves one tile upward
    engine.advance(125);
    const beforeSnapshot = engine.getState();
    expect(beforeSnapshot.ghosts[0]?.direction).toBe("up"); // nosec B101

    // WHEN — one tick in which Ghost 0 moves right
    engine.advance(125);

    // THEN
    expect(engine.getState().ghosts[0]?.direction).toBe("right"); // nosec B101
  });
});
