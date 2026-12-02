import { describe, expect, test, vi } from "vitest";
import { Renderer } from "../src/renderer";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-002.3-S2: The Renderer draws the remaining pellets and power pellets", () => {
  test("given a maze with one pellet and one power pellet collected when drawFrame is called then every remaining pellet is a circle and the collected ones are not drawn", () => {
    // GIVEN
    // a maze from the fixed layout with the standard pellet at (1,1)
    // and the power pellet at (3,1) already collected
    const maze = new Maze();
    const collectedPellet = { row: 1, col: 1 };
    const collectedPower = { row: 3, col: 1 };
    maze.collectPellet(collectedPellet);
    maze.collectPowerPellet(collectedPower);
    const remaining = maze.pelletTiles();
    const remainingPower = maze.powerPelletTiles();

    const context = {
      fillStyle: "",
      fillRect: vi.fn(),
      fillText: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
    };
    // record the fillStyle in force at every arc call
    const arcStyles: string[] = [];
    const originalArc = context.arc;
    context.arc = vi.fn(
      (x: number, y: number, r: number, a: number, b: number) => {
        arcStyles.push(context.fillStyle);
        originalArc(x, y, r, a, b);
      },
    );
    const renderer = new Renderer();

    // WHEN
    renderer.drawFrame({ maze, pacman: maze.pacmanStart() }, context);

    // THEN
    // every remaining standard pellet is drawn as a small filled circle
    // (radius 2) at the centre of its tile
    const pelletArcs = context.arc.mock.calls.filter(
      (call) => call[2] === 2,
    );
    expect(pelletArcs).toHaveLength(remaining.length); // nosec
    const pelletCentres = new Set(
      pelletArcs.map((call) => `${call[0]},${call[1]}`),
    );
    for (const tile of remaining) {
      expect(pelletCentres.has(`${tile.col * 16 + 8},${tile.row * 16 + 8}`)).toBe(
        true,
      ); // nosec
    }

    // every remaining power pellet is drawn as a larger filled circle
    // (radius 5) at the centre of its tile
    const powerArcs = context.arc.mock.calls.filter(
      (call) => call[2] === 5,
    );
    expect(powerArcs).toHaveLength(remainingPower.length); // nosec
    const powerCentres = new Set(
      powerArcs.map((call) => `${call[0]},${call[1]}`),
    );
    for (const tile of remainingPower) {
      expect(powerCentres.has(`${tile.col * 16 + 8},${tile.row * 16 + 8}`)).toBe(
        true,
      ); // nosec
    }

    // no circle is drawn for the two collected pellets
    expect(pelletCentres.has(`${1 * 16 + 8},${1 * 16 + 8}`)).toBe(false); // nosec
    expect(powerCentres.has(`${1 * 16 + 8},${3 * 16 + 8}`)).toBe(false); // nosec

    // the pellet circles use the pellet colour #ffb8ae
    expect(arcStyles).toContain("#ffb8ae"); // nosec
  });
});
