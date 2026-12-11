/**
 * GAMEPLAY-STORY-004-S2 — vulnerability window expires after VULNERABLE_SECONDS.
 *
 * REGRESSION (units bug): engine ticks every STEP_INTERVAL_MS = 125 ms
 * (TICKS_PER_SECOND = 8) but the window counted 360 "frames" as if the
 * engine ran at 60 FPS, keeping ghosts blue ~45 s instead of 6 s.
 *
 * Real GameEngine + real GhostAI + real Renderer, driven through
 * engine.advance(deltaMs) with real elapsed milliseconds (not tick()).
 * Layout keeps a wall at column 6 so a vulnerable ghost can never reach
 * PacMan and be eaten; a stray pellet keeps the game from ending early.
 * Row: # P o . . . # . G G G G #
 */
import { describe, expect, test } from "vitest";
import { GameEngine } from "../src/game-engine";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";
import { Renderer } from "../src/renderer";
import { Scoring } from "../src/scoring";
import {
  GHOST_COLORS,
  STEP_INTERVAL_MS,
} from "../src/constants";

const VULNERABLE_COLOR = "#2121ff"; // blue

const LAYOUT = ["#Po...#.GGGG#"];

interface Ctx {
  fillStyle: unknown;
  calls: { style: unknown }[];
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  beginPath(): void;
  arc(x: number, y: number, r: number, a0: number, a1: number): void;
  fill(): void;
}

function makeCtx(): Ctx {
  const calls: { style: unknown }[] = [];
  const ctx: Ctx = {
    fillStyle: "",
    calls,
    fillRect: () => { calls.push({ style: ctx.fillStyle }); },
    fillText: () => {},
    beginPath: () => {},
    arc: () => {},
    fill: () => { calls.push({ style: ctx.fillStyle }); },
  };
  return ctx;
}

/** Ghost body fill styles from the most recent recorded frame. */
function lastGhostStyles(ctx: Ctx): unknown[] {
  const styles = ctx.calls
    .filter(
      (c) =>
        c.style === VULNERABLE_COLOR ||
        GHOST_COLORS.includes(c.style as string),
    )
    .map((c) => c.style);
  return styles.slice(-4); // four ghosts drawn last in a frame
}

describe("GAMEPLAY-STORY-004-S2: vulnerability window ends after VULNERABLE_SECONDS of real time", () => {
  test("GAMEPLAY-STORY-004-S2: given a power pellet collected when 5.9 s elapsed then ghosts are blue; when 6.0 s elapsed then ghosts are red", () => {
    // GIVEN — real engine, real ghost AI, real renderer, real elapsed time
    const maze = new Maze(LAYOUT);
    const scoring = new Scoring();
    const renderer = new Renderer();
    const ctx = makeCtx();
    let engine: GameEngine;
    const ghostAI = new GhostAI(
      maze,
      () => engine.pacmanTile(),
      () => null,
      () => 0, // seeded RNG — frightened movement cannot disturb the check
    );
    engine = new GameEngine(
      maze,
      { currentIntent: () => "right" as const },
      { drawFrame: (state) => renderer.drawFrame(state, ctx) },
      scoring,
      ghostAI,
    );
    const ghostCount = maze.ghostStarts().length;
    expect(ghostCount).toBe(4); // nosec precondition

    // ── power pellet collected: advance one real tick ───────────────────────
    engine.advance(STEP_INTERVAL_MS);
    expect(maze.powerPelletsRemaining()).toBe(0); // nosec precondition — pellet eaten
    for (let i = 0; i < ghostCount; i++) {
      expect(ghostAI.isVulnerableByIndex(i)).toBe(true); // nosec precondition — ghosts vulnerable
    }

    // ── WHEN: 5.9 s of real time elapsed since the power pellet ─────────────
    ctx.calls.length = 0;
    engine.advance(5900); // total 5.9 s after the pellet tick
    const at5900 = lastGhostStyles(ctx);

    // THEN — ghosts are still blue (vulnerable)
    expect(at5900).toHaveLength(ghostCount); // nosec B101
    expect(at5900.every((s) => s === VULNERABLE_COLOR)).toBe(true); // nosec B101

    // ── WHEN: 6.0 s of real time elapsed since the power pellet ─────────────
    ctx.calls.length = 0;
    engine.advance(100); // total 6.0 s after pellet tick
    const at6000 = lastGhostStyles(ctx);

    // THEN — ghosts are back in per-index colour (window over);
    // GAMEPLAY-STORY-011 replaces "#ff2121" with GHOST_COLORS[ghost.index]
    expect(at6000).toHaveLength(ghostCount); // nosec B101
    expect(at6000.every((s, i) => s === GHOST_COLORS[i])).toBe(true); // nosec B101
    for (let i = 0; i < ghostCount; i++) {
      expect(ghostAI.isVulnerableByIndex(i)).toBe(false); // nosec B101
    }
  });
});
