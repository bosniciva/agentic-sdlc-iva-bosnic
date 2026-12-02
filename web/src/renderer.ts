import type { Maze, Tile } from "./maze";

/** Everything the Renderer needs to draw one frame. */
export interface GameState {
  readonly maze: Maze;
  readonly pacman: Tile;
  /** Current score, drawn as text when present (GAMEPLAY-FE-002.3-S1). */
  readonly score?: number;
  /** Ghost tiles, drawn when present (GAMEPLAY-FE-003.4). */
  readonly ghosts?: readonly Tile[];
  /** Lives left, drawn as text when present (GAMEPLAY-FE-003.4). */
  readonly lives?: number;
  /** True after the game ends; triggers game-over overlay (GAMEPLAY-FE-005.3). */
  readonly isGameOver?: boolean;
  /** Frozen final score shown in the game-over overlay (GAMEPLAY-FE-005.3). */
  readonly finalScore?: number;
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
}

/** Side length of one maze tile in pixels. */
const TILE_SIZE = 16;

const WALL_COLOR = "#1e2a78";
const PACMAN_COLOR = "#ffd800";
const VOID_COLOR = "#000000";
const PELLET_COLOR = "#ffb8ae";
/** One colour per ghost, in start-tile order (GAMEPLAY-FE-003.4-S1). */
const GHOST_COLORS = ["#ff0000", "#ffb8ff", "#00ffff", "#ffb852"];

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

    // PacMan is drawn as a filled circle centred on his tile
    // (GAMEPLAY-FE-001.4-S3); radius 7 is smaller than half a 16px tile.
    context.beginPath();
    context.arc(
      pacman.col * TILE_SIZE + TILE_SIZE / 2,
      pacman.row * TILE_SIZE + TILE_SIZE / 2,
      7,
      0,
      2 * Math.PI,
    );
    context.fillStyle = PACMAN_COLOR;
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

    // Ghosts — a tile-sized square on each ghost's tile (GAMEPLAY-FE-003.4-S1)
    (state.ghosts ?? []).forEach((ghost, index) => {
      context.fillStyle = GHOST_COLORS[index % GHOST_COLORS.length];
      context.fillRect(
        ghost.col * TILE_SIZE,
        ghost.row * TILE_SIZE,
        TILE_SIZE,
        TILE_SIZE,
      );
    });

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
