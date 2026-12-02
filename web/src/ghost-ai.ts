import type { Maze, Tile } from "./maze";

/** Neighbour offsets in tie-break order: up, left, down, right (GAP-002, rule 2). */
const NEIGHBOURS: readonly Tile[] = [
  { row: -1, col: 0 },
  { row: 0, col: -1 },
  { row: 1, col: 0 },
  { row: 0, col: 1 },
];

function distance(a: Tile, b: Tile): number {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}

/**
 * Determines ghost movement (GAMEPLAY-FE-003.1). Pure logic: no canvas,
 * no network calls. Each frame a ghost moves to the walkable neighbouring
 * tile with the smallest Manhattan distance to PacMan.
 */
export class GhostAI {
  #maze: Maze;
  #pacman: () => Tile;

  constructor(maze: Maze, pacmanTile: () => Tile) {
    this.#maze = maze;
    this.#pacman = pacmanTile;
  }

  /** The tile the ghost on `ghost` moves to this frame. */
  nextMove(ghost: Tile): Tile {
    const pacman = this.#pacman();
    let best: Tile = ghost;
    let bestDistance = Infinity;
    for (const delta of NEIGHBOURS) {
      const candidate = { row: ghost.row + delta.row, col: ghost.col + delta.col };
      if (!this.#maze.isWalkable(candidate)) {
        continue;
      }
      const d = distance(candidate, pacman);
      if (d < bestDistance) {
        best = candidate;
        bestDistance = d;
      }
    }
    return best;
  }
}
