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
  /** Blit a cached canvas image (static maze cache); optional for mocks. */
  drawImage?(image: CanvasImageSource, dx: number, dy: number): void;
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

/** Ghost body dimensions (classic 16×16 tile ghost). */
const GHOST_WIDTH = TILE_SIZE;
const GHOST_HEIGHT = TILE_SIZE;
const GHOST_RADIUS = GHOST_WIDTH / 2;
const GHOST_BOTTOM_Y = GHOST_HEIGHT;
const GHOST_BOTTOM_SEGMENTS = 3;
const GHOST_SEGMENT_WIDTH = GHOST_WIDTH / GHOST_BOTTOM_SEGMENTS;

/** One quadratic curve point, relative to the ghost origin (x, y). */
interface GhostBottomQuadratic {
  readonly controlX: number;
  readonly controlY: number;
  readonly endX: number;
  readonly endY: number;
}

/**
 * Wavy-bottom quadratic curve points, precomputed ONCE at module load
 * (PERF-RENDER-S4). Per ghost per frame we only translate them by the
 * ghost origin; no per-frame point arithmetic. Geometry is unchanged.
 */
const GHOST_BOTTOM_QUADRATICS: readonly GhostBottomQuadratic[] = (() => {
  const points: GhostBottomQuadratic[] = [];
  let currentX = GHOST_WIDTH;
  for (let i = 1; i <= GHOST_BOTTOM_SEGMENTS; i++) {
    const endX = GHOST_WIDTH - i * GHOST_SEGMENT_WIDTH;
    const controlX = currentX - GHOST_SEGMENT_WIDTH / 2;
    const controlY = GHOST_BOTTOM_Y + (i % 2 === 1 ? 3 : -3);
    const endY = GHOST_BOTTOM_Y;
    points.push({ controlX, controlY, endX, endY });
    currentX = endX;
  }
  return points;
})();

/** Shared text paint (score / lives / overlays); precomputed constant. */
const TEXT_COLOR = "#ffffff";

/** Fallback normal ghost colour when a per-index colour is missing. */
const GHOST_FALLBACK_COLOR: string = GHOST_COLORS[0] ?? "#ff0000";

/** Normal ghost colour for `index`, or the shared fallback. */
function ghostColor(index: number): string {
  return GHOST_COLORS[index] ?? GHOST_FALLBACK_COLOR;
}

/**
 * Classic ghost body (GAMEPLAY-FE-011.2): rounded top semicircle and a
 * wavy bottom edge; no `fillRect`. The caller sets `fillStyle` first.
 */
function drawGhostBody(context: Context2DLike, x: number, y: number): void {
  context.beginPath();
  context.moveTo?.(x, y + GHOST_RADIUS);
  context.arc(x + GHOST_RADIUS, y + GHOST_RADIUS, GHOST_RADIUS, Math.PI, 2 * Math.PI);
  context.lineTo?.(x + GHOST_WIDTH, y + GHOST_BOTTOM_Y);

  for (const point of GHOST_BOTTOM_QUADRATICS) {
    context.quadraticCurveTo?.(
      x + point.controlX,
      y + point.controlY,
      x + point.endX,
      y + point.endY,
    );
  }

  context.lineTo?.(x, y + GHOST_RADIUS);
  context.closePath?.();
  context.fill();
}


/** Per-ghost renderer state snapshot for render-on-change (PERF-RENDER-S4). */
interface GhostRenderSnapshot {
  row: number;
  col: number;
  vulnerable: boolean;
  direction: Intent | null;
  index: number;
}

type GhostSourceKind = "ghostStates" | "ghosts" | "none";

/** Which ghosts array the renderer will read, mirroring draw logic. */
function ghostSourceKind(state: GameState): GhostSourceKind {
  if (state.ghostStates !== undefined) return "ghostStates";
  if (state.ghosts !== undefined) return "ghosts";
  return "none";
}

function ghostCount(state: GameState, source: GhostSourceKind): number {
  if (source === "ghostStates") return state.ghostStates?.length ?? 0;
  if (source === "ghosts") return state.ghosts?.length ?? 0;
  return 0;
}

function ghostMatchesAt(
  state: GameState,
  source: GhostSourceKind,
  i: number,
  prev: GhostRenderSnapshot,
): boolean {
  if (source === "ghostStates") {
    const gs = state.ghostStates?.[i];
    if (gs === undefined) return false;
    return (
      prev.row === gs.tile.row &&
      prev.col === gs.tile.col &&
      prev.vulnerable === (gs.vulnerable === true) &&
      prev.direction === (gs.direction ?? null) &&
      prev.index === (gs.index ?? i)
    );
  }
  if (source === "ghosts") {
    const ghost = state.ghosts?.[i];
    if (ghost === undefined) return false;
    return (
      prev.row === ghost.row &&
      prev.col === ghost.col &&
      prev.vulnerable === (ghost.vulnerable === true) &&
      prev.direction === (ghost.direction ?? null) &&
      prev.index === (ghost.index ?? i)
    );
  }
  return false;
}

function storeGhostAt(
  state: GameState,
  source: GhostSourceKind,
  i: number,
  target: GhostRenderSnapshot,
): void {
  if (source === "ghostStates") {
    const gs = state.ghostStates?.[i];
    if (gs === undefined) return;
    target.row = gs.tile.row;
    target.col = gs.tile.col;
    target.vulnerable = gs.vulnerable === true;
    target.direction = gs.direction ?? null;
    target.index = gs.index ?? i;
    return;
  }
  if (source === "ghosts") {
    const ghost = state.ghosts?.[i];
    if (ghost === undefined) return;
    target.row = ghost.row;
    target.col = ghost.col;
    target.vulnerable = ghost.vulnerable === true;
    target.direction = ghost.direction ?? null;
    target.index = ghost.index ?? i;
  }
}

/** Content snapshot of everything the renderer draws; no per-frame allocations on match. */
interface RenderSnapshot {
  maze: Maze;
  mazeWidth: number;
  mazeHeight: number;
  mazePelletsRemaining: number;
  mazePowerPelletsRemaining: number;
  pacmanRow: number;
  pacmanCol: number;
  score: number | undefined;
  lives: number | undefined;
  pacmanDirection: Intent;
  tickCounter: number;
  isGameOver: boolean;
  finalScore: number | undefined;
  isPaused: boolean;
  ghostSource: GhostSourceKind;
  ghosts: GhostRenderSnapshot[];
}

function renderedPacmanDirection(state: GameState): Intent {
  return state.pacmanDirection ?? "right";
}

function renderedTickCounter(state: GameState): number {
  return state.tickCounter ?? 0;
}

function renderedIsGameOver(state: GameState): boolean {
  return state.isGameOver ? true : false;
}

function renderedIsPaused(state: GameState): boolean {
  return state.isPaused === true;
}

function snapshotMatches(state: GameState, last: RenderSnapshot | null): boolean {
  if (last === null) return false;
  if (last.maze !== state.maze) return false;
  if (last.mazeWidth !== state.maze.width()) return false;
  if (last.mazeHeight !== state.maze.height()) return false;
  if (last.mazePelletsRemaining !== state.maze.pelletsRemaining()) return false;
  if (last.mazePowerPelletsRemaining !== state.maze.powerPelletsRemaining()) return false;
  if (last.pacmanRow !== state.pacman.row) return false;
  if (last.pacmanCol !== state.pacman.col) return false;
  if (last.score !== state.score) return false;
  if (last.lives !== state.lives) return false;
  if (last.pacmanDirection !== renderedPacmanDirection(state)) return false;
  if (last.tickCounter !== renderedTickCounter(state)) return false;
  if (last.isGameOver !== renderedIsGameOver(state)) return false;
  if (last.finalScore !== state.finalScore) return false;
  if (last.isPaused !== renderedIsPaused(state)) return false;

  const source = ghostSourceKind(state);
  if (last.ghostSource !== source) return false;
  const count = ghostCount(state, source);
  if (last.ghosts.length !== count) return false;
  for (let i = 0; i < count; i++) {
    const prev = last.ghosts[i];
    if (prev === undefined) return false;
    if (!ghostMatchesAt(state, source, i, prev)) return false;
  }
  return true;
}

function storeSnapshot(state: GameState, last: RenderSnapshot | null): RenderSnapshot {
  const source = ghostSourceKind(state);
  const count = ghostCount(state, source);
  const snapshot: RenderSnapshot = last ?? {
    maze: state.maze,
    mazeWidth: 0,
    mazeHeight: 0,
    mazePelletsRemaining: 0,
    mazePowerPelletsRemaining: 0,
    pacmanRow: 0,
    pacmanCol: 0,
    score: undefined,
    lives: undefined,
    pacmanDirection: "right",
    tickCounter: 0,
    isGameOver: false,
    finalScore: undefined,
    isPaused: false,
    ghostSource: "none",
    ghosts: [],
  };
  snapshot.maze = state.maze;
  snapshot.mazeWidth = state.maze.width();
  snapshot.mazeHeight = state.maze.height();
  snapshot.mazePelletsRemaining = state.maze.pelletsRemaining();
  snapshot.mazePowerPelletsRemaining = state.maze.powerPelletsRemaining();
  snapshot.pacmanRow = state.pacman.row;
  snapshot.pacmanCol = state.pacman.col;
  snapshot.score = state.score;
  snapshot.lives = state.lives;
  snapshot.pacmanDirection = renderedPacmanDirection(state);
  snapshot.tickCounter = renderedTickCounter(state);
  snapshot.isGameOver = renderedIsGameOver(state);
  snapshot.finalScore = state.finalScore;
  snapshot.isPaused = renderedIsPaused(state);
  snapshot.ghostSource = source;
  snapshot.ghosts.length = count;
  for (let i = 0; i < count; i++) {
    const target = snapshot.ghosts[i] ?? { row: 0, col: 0, vulnerable: false, direction: null, index: i };
    storeGhostAt(state, source, i, target);
    snapshot.ghosts[i] = target;
  }
  return snapshot;
}

/** Paint background + walls (the static maze); called once per maze per renderer. */
function paintMazeWalls(context: Context2DLike, maze: Maze): void {
  const width = maze.width();
  const height = maze.height();
  context.fillStyle = WALL_COLOR;
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const char = maze.charAt({ row, col });
      if (char === "#" || char === "x") {
        context.fillRect(col * TILE_SIZE, row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }
  }
}

/** Build an offscreen canvas holding background + walls; null when unavailable. */
function createStaticMazeCanvas(maze: Maze): HTMLCanvasElement | null {
  try {
    if (typeof document === "undefined") return null;
    const width = maze.width() * TILE_SIZE;
    const height = maze.height() * TILE_SIZE;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const offscreenContext = canvas.getContext("2d");
    if (!offscreenContext) return null;
    // Context2DLike-compatible surface; real canvas in browser.
    const paintContext = offscreenContext as unknown as Context2DLike;
    paintContext.fillStyle = VOID_COLOR;
    paintContext.fillRect(0, 0, width, height);
    paintMazeWalls(paintContext, maze);
    return canvas;
  } catch {
    return null; // e.g. blocked canvas; per-frame fallback paints walls
  }
}

/**
 * Draws the current game state to the HTML5 Canvas (GAMEPLAY-FE-001.4).
 * Pure drawing: no network calls, no game-state mutation.
 */
export class Renderer {
  /** Last rendered snapshot; reused in place (no per-frame allocation on match). */
  #renderSnapshot: RenderSnapshot | null = null;
  /** Context the last rendered frame was drawn to; re-render on a new target. */
  #renderContext: Context2DLike | null = null;
  /** Offscreen cache holding background + walls, built once per maze (PERF-RENDER-S4). */
  #staticMazeCanvas: HTMLCanvasElement | null = null;
  /** Maze instance + dimensions the offscreen cache was built from. */
  #staticMazeCanvasMaze: Maze | null = null;
  #staticMazeCanvasWidth = -1;
  #staticMazeCanvasHeight = -1;

  /**
   * Draw one frame. Skipped entirely when the visible state (tick counter,
   * paused, game-over, pacman, pellets, ghosts, score/lives, maze...) and
   * the target context are unchanged (PERF-RENDER-S4). Bound instance
   * property so `renderer.drawFrame` can be passed around unbound.
   */
  readonly drawFrame = (state: GameState, context: Context2DLike): void => {
    if (
      this.#renderContext === context &&
      snapshotMatches(state, this.#renderSnapshot)
    ) {
      return; // redundant frame: no canvas calls
    }
    this.#render(state, context);
    this.#renderSnapshot = storeSnapshot(state, this.#renderSnapshot);
    this.#renderContext = context;
  };

  /** Return the cached offscreen static-maze canvas; build it once per maze. */
  #staticMazeCanvasFor(maze: Maze): HTMLCanvasElement | null {
    const width = maze.width() * TILE_SIZE;
    const height = maze.height() * TILE_SIZE;
    if (
      this.#staticMazeCanvas !== null &&
      this.#staticMazeCanvasMaze === maze &&
      this.#staticMazeCanvasWidth === width &&
      this.#staticMazeCanvasHeight === height
    ) {
      return this.#staticMazeCanvas;
    }
    const canvas = createStaticMazeCanvas(maze);
    if (canvas === null) return null;
    this.#staticMazeCanvas = canvas;
    this.#staticMazeCanvasMaze = maze;
    this.#staticMazeCanvasWidth = width;
    this.#staticMazeCanvasHeight = height;
    return canvas;
  }

  #render(state: GameState, context: Context2DLike): void {
    const { maze, pacman } = state;
    const canvasWidth = maze.width() * TILE_SIZE;
    const canvasHeight = maze.height() * TILE_SIZE;

    // clear dynamic tiles each rendered frame
    context.fillStyle = VOID_COLOR;
    context.fillRect(0, 0, canvasWidth, canvasHeight);

    // static maze (background + walls): painted ONCE to an offscreen
    // canvas per maze; per frame just blit it. Fallback re-paints walls.
    if (context.drawImage !== undefined) {
      const staticCanvas = this.#staticMazeCanvasFor(maze);
      if (staticCanvas !== null) {
        context.drawImage(staticCanvas, 0, 0);
      } else {
        paintMazeWalls(context, maze);
      }
    } else {
      paintMazeWalls(context, maze);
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
          : ghostColor(gs.index ?? ghostIndex);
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
          : ghostColor(paletteIndex);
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
      context.fillStyle = TEXT_COLOR;
      context.fillText(`Score ${state.score}`, 8, 13);
    }

    // Remaining lives, top right (GAMEPLAY-FE-003.4-S2)
    if (state.lives !== undefined) {
      context.fillStyle = TEXT_COLOR;
      context.fillText(`Lives ${state.lives}`, maze.width() * TILE_SIZE - 64, 13);
    }

    // "Paused" overlay (GAMEPLAY-FE-010.3): shown while the game is paused.
    if (state.isPaused === true) {
      const cx = (maze.width() * TILE_SIZE) / 2;
      const cy = (maze.height() * TILE_SIZE) / 2;
      context.fillStyle = TEXT_COLOR;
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
