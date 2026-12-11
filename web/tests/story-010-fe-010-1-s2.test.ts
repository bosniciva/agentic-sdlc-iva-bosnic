import { expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import { InputHandler } from "../src/input-handler";
import { Maze } from "../src/maze";
import { fakeTarget } from "./helpers/fake-target";

function layoutWithPacmanAt55FacingRight(): string[] {
  const cells: string[][] = Array.from({ length: 7 }, () =>
    Array<string>(8).fill(" "),
  );
  cells[0][0] = "o"; // one pellet keeps the game from ending; unreachable
  cells[5][4] = "P"; // PacMan starts left of (5,5)
  return cells.map((row) => row.join(""));
}

test("GAMEPLAY-FE-010.1-S2: given PacMan at tile (5,5) facing right when paused and an ArrowUp intent is submitted to the Input Handler and advance(125) is called then PacMan's position remains (5,5), PacMan's direction remains right, and the tick counter is unchanged", () => {
  // GIVEN
  const target = fakeTarget();
  const input = new InputHandler(target);
  const engine = new GameEngine(new Maze(layoutWithPacmanAt55FacingRight()), input, {
    drawFrame: (): void => {},
  });

  target.dispatch("keydown", "ArrowRight");
  engine.advance(125); // PacMan moves from (5,4) to (5,5); currently facing right
  expect(engine.pacmanTile()).toEqual({ row: 5, col: 5 }); // nosec precondition
  expect(engine.pacmanDirection()).toBe("right"); // nosec precondition

  engine.pause();
  const ticksAtPause = engine.tickCount();

  // WHEN
  target.dispatch("keydown", "ArrowUp"); // recorded by Input Handler
  expect(input.currentIntent()).toBe("up"); // nosec precondition
  engine.advance(125);

  // THEN
  expect(engine.pacmanTile()).toEqual({ row: 5, col: 5 }); // nosec
  expect(engine.pacmanDirection()).toBe("right"); // nosec
  expect(engine.tickCount()).toBe(ticksAtPause); // nosec
});
