import type { Maze, Tile } from "./maze";

/**
 * Determines ghost movement (GAMEPLAY-FE-003.1). Pure logic: no canvas,
 * no network calls.
 */
export class GhostAI {
  #pacman: () => Tile;

  constructor(_maze: Maze, pacmanTile: () => Tile) {
    this.#pacman = pacmanTile;
  }

  /** The tile the ghost on `ghost` moves to this frame. */
  nextMove(ghost: Tile): Tile {
    const pacman = this.#pacman();
    if (ghost.col < pacman.col) {
      return { row: ghost.row, col: ghost.col + 1 };
    }
    return ghost;
  }
}
