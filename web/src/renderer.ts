import type { Maze, Tile } from "./maze";
import type { Intent } from "./input-handler";
import { GHOST_COLORS } from "./constants";

/** Per-ghost renderer state (GAMEPLAY-STORY-011 Decision 7). */
export interface GhostState extends Tile {
  /** Last tile direction moved; null before first release. */
  readonly direction?: Intent | null;
  /** True while the ghost is frightened / vulnerable. */
  readonly vulnerable?: boolean;
  /** Per-ghost palette index; array order is fallback. */
  readonly index?: number;
}

/** Everything the Renderer needs to draw one frame. */
export interface GameState {
  readonly maze: Maze;
  readonly pacman: Tile;
  /** Current score, drawn as text when present (GAMEPLAY-FE-002.3-S1). */
  readonly score?: number;
  /** Ghost tiles, drawn when present (GAMEPLAY-FE-003.4). */
  readonly ghosts?: readonly GhostState[];
  /**
   * Ghost tiles with vulnerability flags (GAMEPLAY-FE-004.4).
   * When present, the renderer uses this instead of `ghosts` and applies
   * per-ghost colour. Existing tests that only set `ghosts` are unaffected.
   */
  readonly ghostStates?: readonly {
    tile: Tile;
    vulnerable: boolean;
    /** Per-ghost palette index (GAMEPLAY-STORY-011); array order is fallback. */
    index?: number;
    /** Last tile direction moved; null before first release (GAMEPLAY-FE-011.3). */
    direction?: Intent | null;
  }[];
  /** Lives left, drawn as text when present (GAMEPLAY-FE-003.4). */
  readonly lives?: number;
  /** Last accepted movement intent; null before first move (GAMEPLAY-FE-011.5). */
  readonly pacmanDirection?: Intent | null;
  /** Game-logic tick count; mouth parity uses even/odd (GAMEPLAY-FE-011.4). */
  readonly tickCounter?: number;
  /** True after the game ends; triggers game-over overlay (GAMEPLAY-FE-005.3). */
  readonly isGameOver?: boolean;
  /** Frozen final score shown in the game-over overlay (GAMEPLAY-FE-005.3). */
  readonly finalScore?: number;
  /** True while paused; triggers a "Paused" overlay (GAMEPLAY-FE-010.3). */
  readonly isPaused?: boolean;
}

/** Fully-populated state snapshot returned by GameEngine. */
export interface EngineState extends GameState {
  readonly pacmanDirection: Intent | null;
  readonly tickCounter: number;
  readonly ghosts: readonly GhostState[];
}

/** The slice of the Canvas 2D context the Renderer uses (mockable). */
export interface Context2DLike {
  fillStyle: unknown;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  beginPath(): void;
  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
  ): void;
  fill(): void;
  /** Optional paint for stroked vulnerable mouth. */
  strokeStyle?: unknown;
  /** Optional path commands used for classic ghost shape / eyes. */
  moveTo?(x: number, y: number): void;
  lineTo?(x: number, y: number): void;
  quadraticCurveTo?(
    controlX: number,
    controlY: number,
    x: number,
    y: number,
  ): void;
  ellipse?(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    rotation: number,
    startAngle: number,
    endAngle: number,
  ): void;
  closePath?(): void;
  stroke?(): void;
}

/** Side length of one maze tile in pixels. */
const TILE_SIZE = 16;

const WALL_COLOR = "#1e2a78";
const PACMAN_COLOR = "#ffd800";
const VOID_COLOR = "#000000";
const PELLET_COLOR = "#ffb8ae";
/** Colour for a vulnerable (fleeing) ghost (GAMEPLAY-FE-004.4-S1). */
const VULNERABLE_COLOR = "#2121ff";

/** Eye paint for classic ghosts (GAMEPLAY-STORY-011 Decision 4). */
const GHOST_EYE_WHITE = "#ffffff";
const GHOST_PUPIL_COLOR = "#0000bb";

/** PacMan eye paint (GAMEPLAY-STORY-011 Decision 6). */
const PACMAN_EYE_COLOR = "#333333";

/** Canvas angle for each PacMan direction; mouth opens this way. */
const PACMAN_DIRECTION_ANGLES: Readonly<Record<Intent, number>> = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: (3 * Math.PI) / 2,
};

/** Pupil offset for the last movement direction; centred when `null`. */
function pupilOffset(direction: Intent | null): { dx: number; dy: number } {
  switch (direction) {
    case "right":
      return { dx: 1, dy: 0 };
    case "left":
      return { dx: -1, dy: 0 };
    case "up":
      return { dx: 0, dy: -1 };
    case "down":
      return { dx: 0, dy: 1 };
    default:
      return { dx: 0, dy: 0 };
  }
}

/** Two white sclera with dark-blue direction-aware pupils per eye. */
function drawGhostEyes(
  context: Context2DLike,
  x: number,
  y: number,
  direction: Intent | null,
): void {
  const eyeRadiusX = 2;
  const eyeRadiusY = 2.5;
  const pupilRadius = 1;
  const eyeY = y + TILE_SIZE * 0.35;
  const eyeXs = [x + TILE_SIZE * 0.3, x + TILE_SIZE * 0.7];
  const offset = pupilOffset(direction);

  for (const eyeX of eyeXs) {
    context.fillStyle = GHOST_EYE_WHITE;
    context.beginPath();
    context.ellipse?.(eyeX, eyeY, eyeRadiusX, eyeRadiusY, 0, 0, 2 * Math.PI);
    context.fill();

    context.fillStyle = GHOST_PUPIL_COLOR;
    context.beginPath();
    context.arc(
      eyeX + offset.dx,
      eyeY + offset.dy,
      pupilRadius,
      0,
      2 * Math.PI,
    );
    context.fill();
  }
}

/** Vulnerable ghost face: two white eyes, no pupils, white zigzag mouth. */
function drawVulnerableGhostFace(
  context: Context2DLike,
  x: number,
  y: number,
): void {
  const eyeRadiusX = 2;
  const eyeRadiusY = 2.5;
  const eyeY = y + TILE_SIZE * 0.35;
  const eyeXs = [x + TILE_SIZE * 0.3, x + TILE_SIZE * 0.7];

  context.fillStyle = GHOST_EYE_WHITE;
  for (const eyeX of eyeXs) {
    context.beginPath();
    context.ellipse?.(eyeX, eyeY, eyeRadiusX, eyeRadiusY, 0, 0, 2 * Math.PI);
    context.fill();
  }

  // White zigzag mouth across the lower half of the body.
  context.strokeStyle = GHOST_EYE_WHITE;
  context.beginPath();
  const mouthStartX = x + 3;
  const mouthEndX = x + TILE_SIZE - 3;
  const mouthY = y + TILE_SIZE * 0.68;
  const teeth = 4;
  const segmentWidth = (mouthEndX - mouthStartX) / teeth;
  context.moveTo?.(mouthStartX, mouthY);
  for (let i = 1; i <= teeth; i++) {
    const mouthX = mouthStartX + i * segmentWidth;
    const zigzagY = mouthY + (i % 2 === 1 ? 2 : -2);
    context.lineTo?.(mouthX, zigzagY);
  }
  // End on the baseline at the right edge while retaining the zigzag.
  context.lineTo?.(mouthEndX, mouthY);
  context.stroke?.();
}

/**
 * Classic ghost body (GAMEPLAY-FE-011.2): rounded top semicircle and a
 * wavy bottom edge; no `fillRect`. The caller sets `fillStyle` first.
 */
function drawGhostBody(context: Context2DLike, x: number, y: number): void {
  const width = TILE_SIZE;
  const height = TILE_SIZE;
  const radius = width / 2;
  const bottomY = y + height;
  const bottomSegments = 3;
  const segmentWidth = width / bottomSegments;

  context.beginPath();
  context.moveTo?.(x, y + radius);
  context.arc(x + radius, y + radius, radius, Math.PI, 2 * Math.PI);
  context.lineTo?.(x + width, bottomY);

  let currentX = x + width;
  for (let i = 1; i <= bottomSegments; i++) {
    const endX = x + width - i * segmentWidth;
    const controlX = currentX - segmentWidth / 2;
    const controlY = bottomY + (i % 2 === 1 ? 3 : -3);
    context.quadraticCurveTo?.(controlX, controlY, endX, bottomY);
    currentX = endX;
  }

  context.lineTo?.(x, y + radius);
  context.closePath?.();
  context.fill();
}

/**
 * Draws the current game state to the HTML5 Canvas (GAMEPLAY-FE-001.4).
 * Pure drawing: no network calls, no game-state mutation.
 */
export class Renderer {
  drawFrame(state: GameState, context: Context2DLike): void {
    const { maze, pacman } = state;

    context.fillStyle = VOID_COLOR;
    context.fillRect(0, 0, maze.width() * TILE_SIZE, maze.height() * TILE_SIZE);

    for (let row = 0; row < maze.height(); row++) {
      for (let col = 0; col < maze.width(); col++) {
        const char = maze.charAt({ row, col });
        if (char === "#" || char === "x") {
          context.fillStyle = WALL_COLOR;
          context.fillRect(col * TILE_SIZE, row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        }
      }
    }

    // PacMan — filled arc with a mouth wedge facing pacmanDirection,
    // tick-parity open/close animation, and a small dark eye
    // (GAMEPLAY-FE-001.4-S3 as amended by GAMEPLAY-FE-011.4).
    const pacmanCenterX = pacman.col * TILE_SIZE + TILE_SIZE / 2;
    const pacmanCenterY = pacman.row * TILE_SIZE + TILE_SIZE / 2;
    const pacmanDirection = state.pacmanDirection ?? "right";
    const directionAngle = PACMAN_DIRECTION_ANGLES[pacmanDirection];
    const tickCounter = state.tickCounter ?? 0;
    const mouthWidth =
      tickCounter % 2 === 0 ? Math.PI * 0.5 : Math.PI * 0.1;
    const pacmanStartAngle = directionAngle + mouthWidth / 2;
    const pacmanEndAngle = directionAngle + 2 * Math.PI - mouthWidth / 2;

    context.fillStyle = PACMAN_COLOR;
    context.beginPath();
    context.arc(pacmanCenterX, pacmanCenterY, 7, pacmanStartAngle, pacmanEndAngle);
    context.fill();

    context.fillStyle = PACMAN_EYE_COLOR;
    context.beginPath();
    context.arc(pacmanCenterX, pacmanCenterY - 3, 1, 0, 2 * Math.PI);
    context.fill();

    // Remaining standard pellets — radius 2 filled circles (GAMEPLAY-FE-002.3-S2)
    context.fillStyle = PELLET_COLOR;
    for (const tile of maze.pelletTiles()) {
      context.beginPath();
      context.arc(
        tile.col * TILE_SIZE + TILE_SIZE / 2,
        tile.row * TILE_SIZE + TILE_SIZE / 2,
        2,
        0,
        2 * Math.PI,
      );
      context.fill();
    }

    // Remaining power pellets — radius 5 filled circles (GAMEPLAY-FE-002.3-S2)
    for (const tile of maze.powerPelletTiles()) {
      context.beginPath();
      context.arc(
        tile.col * TILE_SIZE + TILE_SIZE / 2,
        tile.row * TILE_SIZE + TILE_SIZE / 2,
        5,
        0,
        2 * Math.PI,
      );
      context.fill();
    }

    // Ghosts — drawn from ghostStates (with vulnerability colour) when present,
    // otherwise from the legacy ghosts array (GAMEPLAY-FE-003.4-S1 / FE-004.4-S1).
    if (state.ghostStates !== undefined) {
      state.ghostStates.forEach((gs, ghostIndex) => {
        context.fillStyle = gs.vulnerable
          ? VULNERABLE_COLOR
          : GHOST_COLORS[gs.index ?? ghostIndex] ?? GHOST_COLORS[0];
        const ghostX = gs.tile.col * TILE_SIZE;
        const ghostY = gs.tile.row * TILE_SIZE;
        drawGhostBody(context, ghostX, ghostY);
        if (gs.vulnerable) {
          drawVulnerableGhostFace(context, ghostX, ghostY);
        } else {
          drawGhostEyes(context, ghostX, ghostY, gs.direction ?? null);
        }
      });
    } else {
      (state.ghosts ?? []).forEach((ghost, ghostIndex) => {
        const paletteIndex = ghost.index ?? ghostIndex;
        const vulnerable = ghost.vulnerable === true;
        context.fillStyle = vulnerable
          ? VULNERABLE_COLOR
          : GHOST_COLORS[paletteIndex] ?? GHOST_COLORS[0];
        const ghostX = ghost.col * TILE_SIZE;
        const ghostY = ghost.row * TILE_SIZE;
        drawGhostBody(context, ghostX, ghostY);
        if (vulnerable) {
          drawVulnerableGhostFace(context, ghostX, ghostY);
        } else {
          drawGhostEyes(context, ghostX, ghostY, ghost.direction ?? null);
        }
      });
    }

    // Score text over the top row of the canvas — the maze geometry
    // is unchanged (GAMEPLAY-FE-002.3-S1)
    if (state.score !== undefined) {
      context.fillStyle = "#ffffff";
      context.fillText(`Score ${state.score}`, 8, 13);
    }

    // Remaining lives, top right (GAMEPLAY-FE-003.4-S2)
    if (state.lives !== undefined) {
      context.fillStyle = "#ffffff";
      context.fillText(`Lives ${state.lives}`, maze.width() * TILE_SIZE - 64, 13);
    }

    // "Paused" overlay (GAMEPLAY-FE-010.3): shown while the game is paused.
    if (state.isPaused === true) {
      const cx = (maze.width() * TILE_SIZE) / 2;
      const cy = (maze.height() * TILE_SIZE) / 2;
      context.fillStyle = "#ffffff";
      context.fillText("Paused", cx - 24, cy);
    }

    // Game-over overlay (GAMEPLAY-FE-005.3-S1)
    if (state.isGameOver) {
      const cx = (maze.width() * TILE_SIZE) / 2;
      const cy = (maze.height() * TILE_SIZE) / 2;
      context.fillStyle = "#ffff00";
      context.fillText("Game Over", cx - 32, cy - 8);
      if (state.finalScore !== undefined) {
        context.fillText(`Final Score ${state.finalScore}`, cx - 44, cy + 10);
      }
    }
  }
}
