import type { Maze, Tile } from "./maze";

/** Everything the Renderer needs to draw one frame. */
export interface GameState {
  readonly maze: Maze;
  readonly pacman: Tile;
}

/** The slice of the Canvas 2D context the Renderer uses (mockable). */
export interface Context2DLike {
  fillStyle: unknown;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
}

/** Side length of one maze tile in pixels. */
const TILE_SIZE = 16;

const WALL_COLOR = "#1e2a78";
const PACMAN_COLOR = "#ffd800";
const VOID_COLOR = "#000000";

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

    context.fillStyle = PACMAN_COLOR;
    context.fillRect(pacman.col * TILE_SIZE, pacman.row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
  }
}
