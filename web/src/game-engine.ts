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

  constructor(
    maze: Maze,
    input: IntentSource,
    drawer: FrameDrawer,
    scoring?: ScoringSource,
  ) {
    this.#maze = maze;
    this.#input = input;
    this.#drawer = drawer;
    this.#scoring = scoring ?? null;
    this.#pacman = maze.pacmanStart();
  }

  /** PacMan's current tile position. */
  pacmanTile(): Tile {
    return this.#pacman;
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

  /** Processes exactly one frame. */
  tick(): void {
    const intent = this.#input.currentIntent();

    // Try the queued intent first
    if (intent !== null) {
      const target = this.#step(this.#pacman, intent);
      if (this.#maze.isWalkable(target)) {
        this.#pacman = target;
        this.#currentDir = intent;
        this.#collectAt(target);
        this.#drawer.drawFrame(this.#state());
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

    this.#drawer.drawFrame(this.#state());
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
    };
  }

  #step(from: Tile, dir: Intent): Tile {
    const delta = DELTAS[dir];
    return { row: from.row + delta.row, col: from.col + delta.col };
  }
}
