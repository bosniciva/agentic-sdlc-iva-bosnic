import type { Maze, Tile } from "./maze";
import type { Intent } from "./input-handler";
import type { GameState } from "./renderer";
import { STEP_INTERVAL_MS } from "./constants";

/** What the engine reads from the Input Handler. */
export interface IntentSource {
  currentIntent(): Intent | null;
}

/** What the engine calls each frame to draw. */
export interface FrameDrawer {
  drawFrame(state: GameState, context?: unknown): void;
}

/** Pellet-event seam the Scoring component implements (GAMEPLAY-FE-002.1). */
export interface PelletEvents {
  onPelletCollected(): void;
  onPowerPelletCollected(): void;
}

/** What the engine reads from the Scoring component for rendering. */
export interface ScoringSource extends PelletEvents {
  currentScore(): number;
  /** A ghost caught PacMan (GAMEPLAY-FE-003.2); Scoring costs a life. */
  onCollision?(): void;
  /** Lives left, drawn by the Renderer (GAMEPLAY-FE-003.4). */
  livesRemaining?(): number;
}

/** What the engine asks the Ghost AI each frame (GAMEPLAY-FE-003.1). */
export interface GhostSource {
  nextMove(ghost: Tile): Tile;
}

function sameTile(a: Tile, b: Tile): boolean {
  return a.row === b.row && a.col === b.col;
}

const DELTAS: Readonly<Record<Intent, Tile>> = {
  up: { row: -1, col: 0 },
  left: { row: 0, col: -1 },
  down: { row: 1, col: 0 },
  right: { row: 0, col: 1 },
};

/**
 * Frame loop coordinator (GAMEPLAY-FE-001.1): reads the Input Handler,
 * advances PacMan through the Maze, and calls the Renderer each frame.
 * Runs entirely in the browser with no network calls.
 *
 * Movement rule (GAMEPLAY-FE-001.1-S3 — queued turn):
 *   Each tick: if the intent tile is walkable, move there and make the
 *   intent the current direction; otherwise if the current direction's
 *   tile is walkable, keep moving; otherwise stay.
 */
export class GameEngine {
  #maze: Maze;
  #input: IntentSource;
  #drawer: FrameDrawer;
  #pacman: Tile;
  /** The direction PacMan is currently travelling, or null before first move. */
  #currentDir: Intent | null = null;
  /** Accumulated time in ms since the last step (GAMEPLAY-FE-001.1-S4). */
  #accumulator = 0;
  /** Notified of pellet pickups and read for the score (GAMEPLAY-FE-002.1). */
  #scoring: ScoringSource | null;
  /** Moves the ghosts each frame; null disables ghosts (GAMEPLAY-FE-003.2). */
  #ghostAI: GhostSource | null;
  /** Current ghost tiles; empty when no Ghost AI is wired. */
  #ghosts: Tile[];

  constructor(
    maze: Maze,
    input: IntentSource,
    drawer: FrameDrawer,
    scoring?: ScoringSource,
    ghostAI?: GhostSource,
  ) {
    this.#maze = maze;
    this.#input = input;
    this.#drawer = drawer;
    this.#scoring = scoring ?? null;
    this.#ghostAI = ghostAI ?? null;
    this.#pacman = maze.pacmanStart();
    this.#ghosts = this.#ghostAI ? maze.ghostStarts() : [];
  }

  /** PacMan's current tile position. */
  pacmanTile(): Tile {
    return this.#pacman;
  }

  /** The current tiles of the four ghosts (empty without a Ghost AI). */
  ghostTiles(): Tile[] {
    return [...this.#ghosts];
  }

  /**
   * Feeds elapsed wall-clock time into the engine (GAMEPLAY-FE-001.1-S4).
   * Runs one tick per full STEP_INTERVAL_MS and carries the remainder
   * over to the next call.
   */
  advance(deltaMs: number): void {
    this.#accumulator += deltaMs;
    while (this.#accumulator >= STEP_INTERVAL_MS) {
      this.tick();
      this.#accumulator -= STEP_INTERVAL_MS;
    }
  }

  /**
   * Processes exactly one frame. Ghosts choose their move from PacMan's
   * position before he moves; then PacMan moves; then a collision (shared
   * tile, or a same-frame swap) costs a life and resets every character to
   * its start tile (GAP-002, rules 3 and 4).
   */
  tick(): void {
    const before = this.#pacman;
    const ghostMoves = this.#ghostAI
      ? this.#ghosts.map((ghost) => this.#ghostAI!.nextMove(ghost))
      : this.#ghosts;

    this.#movePacman();

    const collided = ghostMoves.some(
      (next, i) =>
        sameTile(next, this.#pacman) ||
        (sameTile(next, before) && sameTile(this.#pacman, this.#ghosts[i])),
    );
    if (collided) {
      this.#scoring?.onCollision?.();
      this.#resetPositions();
    } else {
      this.#ghosts = [...ghostMoves];
    }

    this.#drawer.drawFrame(this.#state());
  }

  /** Moves PacMan by the queued intent, else by his current direction. */
  #movePacman(): void {
    const intent = this.#input.currentIntent();

    // Try the queued intent first
    if (intent !== null) {
      const target = this.#step(this.#pacman, intent);
      if (this.#maze.isWalkable(target)) {
        this.#pacman = target;
        this.#currentDir = intent;
        this.#collectAt(target);
        return;
      }
    }

    // Fall back to the current direction
    if (this.#currentDir !== null) {
      const target = this.#step(this.#pacman, this.#currentDir);
      if (this.#maze.isWalkable(target)) {
        this.#pacman = target;
        this.#collectAt(target);
      }
    }
  }

  /** PacMan and every ghost go back to their start tiles. */
  #resetPositions(): void {
    this.#pacman = this.#maze.pacmanStart();
    this.#currentDir = null;
    this.#ghosts = this.#ghostAI ? this.#maze.ghostStarts() : [];
  }

  /** Collects any pellet on PacMan's new tile and notifies the seam. */
  #collectAt(tile: Tile): void {
    if (this.#maze.hasPellet(tile)) {
      this.#maze.collectPellet(tile);
      this.#scoring?.onPelletCollected();
    }
    if (this.#maze.hasPowerPellet(tile)) {
      this.#maze.collectPowerPellet(tile);
      this.#scoring?.onPowerPelletCollected();
    }
  }

  /** The GameState for the current position, including the score. */
  #state(): GameState {
    return {
      maze: this.#maze,
      pacman: this.#pacman,
      score: this.#scoring?.currentScore() ?? 0,
      ghosts: [...this.#ghosts],
      lives: this.#scoring?.livesRemaining?.(),
    };
  }

  #step(from: Tile, dir: Intent): Tile {
    const delta = DELTAS[dir];
    return { row: from.row + delta.row, col: from.col + delta.col };
  }
}
