import type { Maze, Tile } from "./maze";
import type { Intent } from "./input-handler";
import type { GameState } from "./renderer";

/** What the engine reads from the Input Handler. */
export interface IntentSource {
  currentIntent(): Intent | null;
}

/** What the engine calls each frame to draw. */
export interface FrameDrawer {
  drawFrame(state: GameState, context?: unknown): void;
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

  constructor(maze: Maze, input: IntentSource, drawer: FrameDrawer) {
    this.#maze = maze;
    this.#input = input;
    this.#drawer = drawer;
    this.#pacman = maze.pacmanStart();
  }

  /** PacMan's current tile position. */
  pacmanTile(): Tile {
    return this.#pacman;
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
        this.#drawer.drawFrame({ maze: this.#maze, pacman: this.#pacman });
        return;
      }
    }

    // Fall back to the current direction
    if (this.#currentDir !== null) {
      const target = this.#step(this.#pacman, this.#currentDir);
      if (this.#maze.isWalkable(target)) {
        this.#pacman = target;
      }
    }

    this.#drawer.drawFrame({ maze: this.#maze, pacman: this.#pacman });
  }

  #step(from: Tile, dir: Intent): Tile {
    const delta = DELTAS[dir];
    return { row: from.row + delta.row, col: from.col + delta.col };
  }
}
