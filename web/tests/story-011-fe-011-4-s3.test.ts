import { describe, expect, test } from "vitest";
import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";

const DARK_EYE = "#333333";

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
    fill(): void {
      calls.push({ name: "fill", args: [], fillStyle: ctx.fillStyle });
    },
    calls,
  };
  return ctx;
}

describe("GAMEPLAY-FE-011.4-S3: small dark eye drawn above PacMan's mouth wedge", () => {
  test("GAMEPLAY-FE-011.4-S3: given pacmanDirection right and tickCounter 2 when drawFrame is called then a dark eye arc+fill uses #333333 with centre y above PacMan tile centre", () => {
    // GIVEN
    const maze = new Maze();
    const renderer = new Renderer();
    const ctx = recordingContext();
    const pacman = maze.pacmanStart();

    // WHEN
    renderer.drawFrame(
      {
        maze,
        pacman,
        pacmanDirection: "right",
        tickCounter: 2,
      },
      ctx,
    );

    // THEN
    const eyeArcs = ctx.calls.filter(
      (call) => call.name === "arc" && call.fillStyle === DARK_EYE,
    );
    expect(eyeArcs.length).toBeGreaterThanOrEqual(1); // nosec B101

    const eyeArc = eyeArcs[0]!;
    const eyeY = eyeArc.args[1] as number;
    const pacmanCentreY = pacman.row * 16 + 8;
    expect(eyeY).toBeLessThan(pacmanCentreY); // nosec B101

    // The eye arc is followed by a fill while the dark fillStyle is active.
    const eyeArcIndex = ctx.calls.indexOf(eyeArc);
    expect(
      ctx.calls
        .slice(eyeArcIndex + 1)
        .some((call) => call.name === "fill" && call.fillStyle === DARK_EYE),
    ).toBe(true); // nosec B101
  });
});
