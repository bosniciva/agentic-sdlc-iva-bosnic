import { describe, expect, test } from "vitest";
import { Maze, type Tile } from "../src/maze";
import { Renderer } from "../src/renderer";
import type { Intent } from "../src/input-handler";

const WHITE = "#ffffff";
const DARK_BLUE = "#0000bb";

interface RecordedCall {
  readonly name: string;
  readonly args: readonly unknown[];
  readonly fillStyle: unknown;
}

function recordingContext() {
  const calls: RecordedCall[] = [];
  const ctx = {
    fillStyle: "" as unknown,
    fillRect(...args: readonly unknown[]): void {
      calls.push({ name: "fillRect", args, fillStyle: ctx.fillStyle });
    },
    fillText(...args: readonly unknown[]): void {},
    beginPath(): void {},
    arc(...args: readonly unknown[]): void {
      calls.push({ name: "arc", args, fillStyle: ctx.fillStyle });
    },
    fill(): void {},
    moveTo(...args: readonly unknown[]): void {},
    lineTo(...args: readonly unknown[]): void {},
    quadraticCurveTo(...args: readonly unknown[]): void {},
    ellipse(...args: readonly unknown[]): void {
      calls.push({ name: "ellipse", args, fillStyle: ctx.fillStyle });
    },
    calls,
  };
  return ctx;
}

function drawSnapshot(direction: Intent | null): RecordedCall[] {
  const maze = new Maze();
  const renderer = new Renderer();
  const ctx = recordingContext();
  const ghostTile: Tile = maze.ghostStarts()[0]!;
  renderer.drawFrame(
    {
      maze,
      pacman: maze.pacmanStart(),
      ghostStates: [{ tile: ghostTile, vulnerable: false, direction, index: 0 }],
    },
    ctx,
  );
  return ctx.calls;
}

function scleraCentres(calls: readonly RecordedCall[]): number[] {
  return calls
    .filter((call) => call.name === "ellipse" && call.fillStyle === WHITE)
    .map((call) => call.args[0] as number);
}

function pupilCentres(calls: readonly RecordedCall[]): number[] {
  return calls
    .filter((call) => call.name === "arc" && call.fillStyle === DARK_BLUE)
    .map((call) => call.args[0] as number);
}

describe("GAMEPLAY-FE-011.3-S2: pupils shift toward direction; centred when direction is null", () => {
  test("GAMEPLAY-FE-011.3-S2: given direction right versus null when drawFrame is called then pupils shift right only for right and pupil x equals sclera x when direction is null", () => {
    // GIVEN — two snapshots: direction right, and direction null
    const rightCalls = drawSnapshot("right");
    const nullCalls = drawSnapshot(null);

    // WHEN — renderer has drawn each snapshot

    // THEN — in right snapshot every pupil x is greater than matching sclera x
    const rightSclera = scleraCentres(rightCalls);
    const rightPupils = pupilCentres(rightCalls);
    expect(rightSclera).toHaveLength(2); // nosec B101
    expect(rightPupils).toHaveLength(2); // nosec B101
    for (let i = 0; i < rightSclera.length; i++) {
      expect(rightPupils[i]!).toBeGreaterThan(rightSclera[i]!); // nosec B101
    }

    // THEN — in null snapshot every pupil x equals matching sclera x
    const nullSclera = scleraCentres(nullCalls);
    const nullPupils = pupilCentres(nullCalls);
    expect(nullSclera).toHaveLength(2); // nosec B101
    expect(nullPupils).toHaveLength(2); // nosec B101
    for (let i = 0; i < nullSclera.length; i++) {
      expect(nullPupils[i]!).toBe(nullSclera[i]!); // nosec B101
    }
  });
});
